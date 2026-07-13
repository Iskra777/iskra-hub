import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { CloudinaryService } from "../uploads/cloudinary.service";
import { PollsService } from "./polls.service";
import { AchievementsService } from "../achievements/achievements.service";
import { CreatePostDto } from "./dto/create-post.dto";
import { UpdatePostDto } from "./dto/update-post.dto";

const AUTHOR_SELECT = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
} as const;

// options НЕ тянем напрямую — считаем их отдельно через PollsService,
// чтобы не дублировать логику подсчёта процентов в двух местах
const POST_INCLUDE = {
  author: { select: AUTHOR_SELECT },
  topic: true,
  poll: { select: { id: true, question: true, expiresAt: true } },
  _count: { select: { comments: true, likes: true, reactions: true } },
} as const;

@Injectable()
export class PostsService {
  constructor(
    private cloudinary: CloudinaryService,
    private pollsService: PollsService,
    private achievements: AchievementsService,
  ) {}

  async create(authorId: string, dto: CreatePostDto) {
    const tags = this.extractHashtags(dto.content);

    if (dto.poll && dto.poll.options.length < 2) {
      throw new BadRequestException("Опрос должен содержать минимум 2 варианта");
    }

    const post = await prisma.post.create({
      data: {
        authorId,
        content: dto.content,
        images: dto.images ?? [],
        videoUrl: dto.videoUrl,
        topicId: dto.topicId,
        isDraft: dto.isDraft ?? false,
        tags,
        ...(dto.poll && {
          poll: {
            create: {
              question: dto.poll.question,
              expiresAt: dto.poll.expiresAt ? new Date(dto.poll.expiresAt) : undefined,
              options: { create: dto.poll.options.map((o) => ({ text: o.text })) },
            },
          },
        }),
      },
      include: POST_INCLUDE,
    });

    if (!dto.isDraft) {
      await this.achievements.checkPostMilestones(authorId);
    }

    const [enriched] = await this.attachPollResults([post], authorId);
    return enriched;
  }

  async uploadImage(file: Express.Multer.File) {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.mimetype)) {
      throw new BadRequestException("Разрешены только JPG, PNG, WEBP, GIF");
    }
    if (file.size > 8 * 1024 * 1024) {
      throw new BadRequestException("Максимальный размер изображения — 8 МБ");
    }
    const result = await this.cloudinary.uploadBuffer(file.buffer, {
      folder: "iskra-hub/posts",
    });
    return { url: result.secure_url };
  }

  /**
   * Донасыщает посты посчитанными результатами опросов.
   * Один доп. запрос на пост с опросом — приемлемо для ленты в 20 постов,
   * при масштабировании можно собрать в один batched-запрос через groupBy.
   */
  private async attachPollResults<T extends { poll: { id: string } | null }>(
    posts: T[],
    viewerId?: string,
  ): Promise<T[]> {
    return Promise.all(
      posts.map(async (post) => {
        if (!post.poll) return post;
        const results = await this.pollsService.getResults(post.poll.id, viewerId);
        return { ...post, poll: { ...post.poll, ...results } };
      }),
    );
  }

  async findFeed(params: { cursor?: string; take?: number; topicSlug?: string; viewerId?: string }) {
    const { cursor, take = 20, topicSlug, viewerId } = params;

    const posts = await prisma.post.findMany({
      where: {
        isDraft: false,
        ...(topicSlug ? { topic: { slug: topicSlug } } : {}),
      },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: take + 1, // +1 — чтобы понять, есть ли следующая страница
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: POST_INCLUDE,
    });

    const hasMore = posts.length > take;
    const rawItems = hasMore ? posts.slice(0, take) : posts;
    const items = await this.attachPollResults(rawItems, viewerId);

    return {
      items,
      nextCursor: hasMore ? rawItems[rawItems.length - 1].id : null,
    };
  }

  async findOne(id: string, viewerId?: string) {
    const post = await prisma.post.findUnique({
      where: { id },
      include: POST_INCLUDE,
    });
    if (!post) throw new NotFoundException("Пост не найден");

    if (post.isDraft && post.authorId !== viewerId) {
      // Чужой черновик — как будто его не существует, не палим сам факт существования
      throw new NotFoundException("Пост не найден");
    }

    const [enriched] = await this.attachPollResults([post], viewerId);
    return enriched;
  }

  async findByAuthor(authorId: string, includeDrafts: boolean, viewerId?: string) {
    const posts = await prisma.post.findMany({
      where: { authorId, ...(includeDrafts ? {} : { isDraft: false }) },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      include: POST_INCLUDE,
    });
    return this.attachPollResults(posts, viewerId);
  }

  async update(userId: string, postId: string, dto: UpdatePostDto) {
    await this.assertOwnership(userId, postId);

    const tags = dto.content ? this.extractHashtags(dto.content) : undefined;

    return prisma.post.update({
      where: { id: postId },
      data: {
        ...(dto.content !== undefined && { content: dto.content, tags }),
        ...(dto.images !== undefined && { images: dto.images }),
        ...(dto.videoUrl !== undefined && { videoUrl: dto.videoUrl }),
        ...(dto.topicId !== undefined && { topicId: dto.topicId }),
        ...(dto.isDraft !== undefined && { isDraft: dto.isDraft }),
      },
      include: POST_INCLUDE,
    });
  }

  async remove(userId: string, postId: string) {
    await this.assertOwnership(userId, postId);
    await prisma.post.delete({ where: { id: postId } });
    return { success: true };
  }

  async togglePin(userId: string, postId: string) {
    const post = await this.assertOwnership(userId, postId);

    if (post.isPinned) {
      return prisma.post.update({
        where: { id: postId },
        data: { isPinned: false },
        include: POST_INCLUDE,
      });
    }

    // Транзакция: снимаем закреп со старого поста и закрепляем новый атомарно —
    // иначе при параллельных запросах можно получить 2 закреплённых поста
    return prisma.$transaction(async (tx) => {
      await tx.post.updateMany({
        where: { authorId: userId, isPinned: true },
        data: { isPinned: false },
      });
      return tx.post.update({
        where: { id: postId },
        data: { isPinned: true },
        include: POST_INCLUDE,
      });
    });
  }

  private async assertOwnership(userId: string, postId: string) {
    const post = await prisma.post.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException("Пост не найден");
    if (post.authorId !== userId) {
      throw new ForbiddenException("Это не ваш пост");
    }
    return post;
  }

  private extractHashtags(content: string): string[] {
    const matches = content.match(/#[\wа-яёА-ЯЁ]+/gu) ?? [];
    const unique = new Set(matches.map((tag) => tag.slice(1).toLowerCase()));
    return Array.from(unique).slice(0, 10); // защита от спама тегами
  }
}
