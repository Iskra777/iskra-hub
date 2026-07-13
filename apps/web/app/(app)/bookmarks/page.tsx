"use client";

import { useEffect, useState } from "react";
import { SparkLoader, GlassCard } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { PostCard } from "@/components/PostCard";

export default function BookmarksPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadMore(reset = false) {
    setLoading(true);
    const data = await api<{ items: any[]; nextCursor: string | null }>(
      `/bookmarks${!reset && cursor ? `?cursor=${cursor}` : ""}`,
    );
    setPosts((prev) => (reset ? data.items : [...prev, ...data.items]));
    setCursor(data.nextCursor);
    setLoading(false);
  }

  useEffect(() => {
    loadMore(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading && posts.length === 0) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <SparkLoader size={56} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 font-display text-2xl font-bold">Закладки</h1>
      <div className="flex flex-col gap-3">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
        {posts.length === 0 && !loading && (
          <GlassCard className="p-8 text-center text-sm text-ink-dim">
            Тут поки що пусто — збережені пости з&apos;являться тут
          </GlassCard>
        )}
      </div>

      {!loading && cursor && (
        <button
          onClick={() => loadMore(false)}
          className="mx-auto mt-4 block text-sm text-ink-dim hover:text-spark"
        >
          Завантажити ще
        </button>
      )}
    </div>
  );
}
