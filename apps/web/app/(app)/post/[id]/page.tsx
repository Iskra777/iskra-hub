"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { GlassCard, Avatar, Button, SparkLoader } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { PostCard } from "@/components/PostCard";

export default function PostDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [post, setPost] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [commentsCursor, setCommentsCursor] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    async function loadAll() {
      setLoading(true);
      const [postData, commentsData] = await Promise.all([
        api<any>(`/posts/${id}`),
        api<{ items: any[]; nextCursor: string | null }>(`/posts/${id}/comments`),
      ]);
      setPost(postData);
      setComments(commentsData.items);
      setCommentsCursor(commentsData.nextCursor);
      setLoading(false);
    }
    loadAll();
  }, [id]);

  async function loadMoreComments() {
    if (!commentsCursor) return;
    setLoadingMore(true);
    const data = await api<{ items: any[]; nextCursor: string | null }>(
      `/posts/${id}/comments?cursor=${commentsCursor}`,
    );
    setComments((prev) => [...prev, ...data.items]);
    setCommentsCursor(data.nextCursor);
    setLoadingMore(false);
  }

  async function handleComment() {
    if (!commentText.trim()) return;
    const created = await api<any>(`/posts/${id}/comments`, {
      method: "POST",
      body: JSON.stringify({ content: commentText }),
    });
    // Добавляем сразу в конец локально — не перезапрашиваем список,
    // чтобы не потерять уже подгруженные страницы курсорной пагинации
    setComments((prev) => [...prev, created]);
    setCommentText("");
  }

  if (loading || !post) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <SparkLoader size={56} />
      </div>
    );
  }

  // Строим дерево комментариев из плоского списка (parentId), полученного с бэка
  const topLevel = comments.filter((c) => !c.parentId);
  const repliesOf = (parentId: string) => comments.filter((c) => c.parentId === parentId);

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <PostCard post={post} />

      <GlassCard className="mt-4 p-4">
        <textarea
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          placeholder="Написати коментар..."
          rows={2}
          className="w-full resize-none bg-transparent text-base outline-none placeholder:text-ink-dim sm:text-sm"
        />
        <div className="mt-2 flex justify-end">
          <Button size="sm" disabled={!commentText.trim()} onClick={handleComment}>
            Відповісти
          </Button>
        </div>
      </GlassCard>

      <div className="mt-4 flex flex-col gap-3">
        {topLevel.map((comment) => (
          <div key={comment.id}>
            <CommentItem comment={comment} />
            {repliesOf(comment.id).length > 0 && (
              <div className="ml-8 mt-2 flex flex-col gap-2 border-l border-line pl-4">
                {repliesOf(comment.id).map((reply) => (
                  <CommentItem key={reply.id} comment={reply} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {commentsCursor && (
        <button
          onClick={loadMoreComments}
          disabled={loadingMore}
          className="mx-auto mt-4 block text-sm text-ink-dim hover:text-spark"
        >
          {loadingMore ? "Завантаження..." : "Завантажити ще коментарі"}
        </button>
      )}
    </div>
  );
}

function CommentItem({ comment }: { comment: any }) {
  return (
    <div className="flex gap-2.5">
      <Avatar src={comment.author.avatarUrl} alt={comment.author.displayName} size="sm" />
      <div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{comment.author.displayName}</span>
          <span className="font-mono text-xs text-ink-dim">@{comment.author.username}</span>
        </div>
        <p className="text-sm text-ink">{comment.content}</p>
      </div>
    </div>
  );
}
