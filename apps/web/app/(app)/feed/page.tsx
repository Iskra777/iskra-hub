"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { PostCard } from "@/components/PostCard";
import { PostCardSkeleton } from "@/components/PostCardSkeleton";
import { PostComposer } from "@/components/PostComposer";
import { ErrorState } from "@/components/ErrorState";
import { EmptyState } from "@/components/EmptyState";
import { TopicsStrip, OnlineStrip } from "@/components/FeedMobilePanels";
import { SparkLoader } from "@iskra-hub/ui";

export default function FeedPage() {
  const searchParams = useSearchParams();
  const topic = searchParams.get("topic");
  const [posts, setPosts] = useState<any[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Запоминаем, какой именно вызов упал — иначе retry на "довантаженні"
  // мог бы вызвать loadFeed(false) для упавшего ПЕРВОГО (reset) запроса и задублировать посты
  const [errorWasReset, setErrorWasReset] = useState(false);

  const loadFeed = useCallback(
    async (reset = false) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (topic) params.set("topic", topic);
        if (!reset && cursor) params.set("cursor", cursor);
        const qs = params.toString();
        const data = await api<{ items: any[]; nextCursor: string | null }>(
          `/posts/feed${qs ? `?${qs}` : ""}`,
        );
        setPosts((prev) => (reset ? data.items : [...prev, ...data.items]));
        setCursor(data.nextCursor);
      } catch (err: any) {
        setError(err.message || "Не вдалося завантажити стрічку.");
        setErrorWasReset(reset);
      } finally {
        setLoading(false);
      }
    },
    [cursor, topic],
  );

  useEffect(() => {
    loadFeed(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 font-display text-2xl font-bold">Стрічка</h1>

      <TopicsStrip activeTopic={topic} />
      <OnlineStrip />

      {topic && (
        <div className="mb-4 hidden items-center gap-2 text-sm text-ink-dim lg:flex">
          <span>Фільтр за темою: {topic}</span>
          <Link href="/feed" className="text-spark hover:underline">
            Скинути
          </Link>
        </div>
      )}

      <div className="mb-4">
        <PostComposer onPosted={() => loadFeed(true)} />
      </div>

      <div className="flex flex-col gap-3">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
      </div>

      {loading && posts.length === 0 && (
        <div className="flex flex-col gap-3">
          <PostCardSkeleton />
          <PostCardSkeleton />
          <PostCardSkeleton />
        </div>
      )}

      {!loading && error && (errorWasReset || posts.length === 0) && (
        <ErrorState message={error} onRetry={() => loadFeed(true)} />
      )}

      {!loading && !error && posts.length === 0 && (
        <EmptyState
          title={topic ? "У цій темі поки що немає постів" : "Тут поки що тихо"}
          description={
            topic
              ? "Станьте першим, хто напише про це!"
              : "Станьте першим, хто поділиться думкою в Iskra Hub!"
          }
          actionLabel="Написати пост"
          onAction={() => document.getElementById("post-composer-textarea")?.focus()}
        />
      )}

      {loading && posts.length > 0 && (
        <div className="flex justify-center py-8">
          <SparkLoader />
        </div>
      )}

      {!loading && error && !errorWasReset && posts.length > 0 && (
        <div className="mt-4 flex flex-col items-center gap-2 text-sm text-ink-dim">
          <span>Не вдалося завантажити ще пости.</span>
          <button onClick={() => loadFeed(false)} className="text-spark hover:underline">
            Спробувати ще раз
          </button>
        </div>
      )}

      {!loading && !error && cursor && (
        <button
          onClick={() => loadFeed(false)}
          className="mx-auto mt-4 block text-sm text-ink-dim hover:text-spark"
        >
          Завантажити ще
        </button>
      )}
    </div>
  );
}
