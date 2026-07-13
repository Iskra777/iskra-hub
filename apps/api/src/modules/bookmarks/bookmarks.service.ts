import { Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";

@Injectable()
export class BookmarksService {
  async toggle(userId: string, postId: string) {
    const post = await prisma.post.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException("Пост не найден");

    const existing = await prisma.bookmark.findUnique({
      where: { userId_postId: { userId, postId } },
    });

    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      return { bookmarked: false };
    }

    await prisma.bookmark.create({ data: { userId, postId } });
    return { bookmarked: true };
  }

  async getMyBookmarks(userId: string, cursor?: string, take = 20) {
    const bookmarks = await prisma.bookmark.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        post: {
          include: {
            author: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
            topic: true,
            _count: { select: { comments: true, likes: true } },
          },
        },
      },
    });

    const hasMore = bookmarks.length > take;
    const items = hasMore ? bookmarks.slice(0, take) : bookmarks;

    return {
      items: items.map((b) => b.post),
      nextCursor: hasMore ? items[items.length - 1].id : null,
    };
  }
}
