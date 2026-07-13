import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { NotificationsService } from "../notifications/notifications.service";
import { CreateCommentDto } from "./dto/create-comment.dto";

const AUTHOR_SELECT = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
} as const;

@Injectable()
export class CommentsService {
  constructor(private notifications: NotificationsService) {}

  async create(userId: string, postId: string, dto: CreateCommentDto) {
    const post = await prisma.post.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException("Пост не найден");

    let parent: Awaited<ReturnType<typeof prisma.comment.findUnique>> = null;
    if (dto.parentId) {
      parent = await prisma.comment.findUnique({ where: { id: dto.parentId } });
      if (!parent || parent.postId !== postId) {
        throw new NotFoundException("Родительский комментарий не найден");
      }
    }

    const comment = await prisma.comment.create({
      data: {
        postId,
        authorId: userId,
        content: dto.content,
        parentId: dto.parentId,
      },
      include: { author: { select: AUTHOR_SELECT } },
    });

    // Если это ответ на комментарий — уведомляем автора родительского комментария,
    // иначе — автора поста
    if (parent) {
      await this.notifications.notify({
        recipientId: parent.authorId,
        actorId: userId,
        type: "COMMENT",
        entityId: comment.id,
      });
    } else {
      await this.notifications.notify({
        recipientId: post.authorId,
        actorId: userId,
        type: "COMMENT",
        entityId: comment.id,
      });
    }

    return comment;
  }

  async getForPost(postId: string, cursor?: string, take = 20) {
    // Пагинируем комментарии верхнего уровня; ответы на них подгружаем следом
    // одним запросом и отдаём вместе — фронт строит дерево (1 уровень вложенности)
    // из плоского списка, поэтому важно не разрывать топ-комментарий и его ответы по разным страницам
    const topLevel = await prisma.comment.findMany({
      where: { postId, parentId: null },
      include: { author: { select: AUTHOR_SELECT } },
      orderBy: { createdAt: "asc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    const hasMore = topLevel.length > take;
    const items = hasMore ? topLevel.slice(0, take) : topLevel;

    const replies = items.length
      ? await prisma.comment.findMany({
          where: { parentId: { in: items.map((c) => c.id) } },
          include: { author: { select: AUTHOR_SELECT } },
          orderBy: { createdAt: "asc" },
        })
      : [];

    return {
      items: [...items, ...replies],
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }

  async update(userId: string, commentId: string, content: string) {
    const comment = await this.assertOwnership(userId, commentId);
    return prisma.comment.update({
      where: { id: comment.id },
      data: { content },
      include: { author: { select: AUTHOR_SELECT } },
    });
  }

  async remove(userId: string, commentId: string) {
    await this.assertOwnership(userId, commentId);
    // onDelete: Cascade в схеме сам подчистит вложенные ответы
    await prisma.comment.delete({ where: { id: commentId } });
    return { success: true };
  }

  private async assertOwnership(userId: string, commentId: string) {
    const comment = await prisma.comment.findUnique({ where: { id: commentId } });
    if (!comment) throw new NotFoundException("Комментарий не найден");
    if (comment.authorId !== userId) throw new ForbiddenException("Это не ваш комментарий");
    return comment;
  }
}
