"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Avatar } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { usePresenceStore } from "@/lib/presence-store";

const SCROLL_STRIP_CLASS =
  "mb-4 flex gap-2 overflow-x-auto pb-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

interface Topic {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
}

interface FollowedUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isOnline: boolean;
}

// На lg+ теми і онлайн-підписки живуть в RightPanel — тут дублюємо тільки для <lg,
// де RightPanel взагалі не рендериться (нема місця для третьої колонки).
export function TopicsStrip({ activeTopic }: { activeTopic: string | null }) {
  const [topics, setTopics] = useState<Topic[]>([]);

  useEffect(() => {
    api<Topic[]>("/topics").then(setTopics).catch(() => {});
  }, []);

  if (topics.length === 0) return null;

  return (
    <div className={SCROLL_STRIP_CLASS}>
      <Link
        href="/feed"
        className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
          !activeTopic ? "border-spark bg-spark-dim text-spark-soft" : "border-line text-ink-dim hover:bg-white/5"
        }`}
      >
        Всі
      </Link>
      {topics.map((t) => (
        <Link
          key={t.id}
          href={`/feed?topic=${t.slug}`}
          className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
            activeTopic === t.slug
              ? "border-spark bg-spark-dim text-spark-soft"
              : "border-line text-ink-dim hover:bg-white/5"
          }`}
        >
          <span>{t.icon}</span>
          <span>{t.name}</span>
        </Link>
      ))}
    </div>
  );
}

export function OnlineStrip() {
  const username = useAuthStore((s) => s.user?.username);
  const [following, setFollowing] = useState<FollowedUser[]>([]);
  const presenceOverrides = usePresenceStore((s) => s.overrides);

  useEffect(() => {
    if (!username) return;
    api<{ items: FollowedUser[] }>(`/users/${username}/following`)
      .then((data) => setFollowing(data.items))
      .catch(() => {});
  }, [username]);

  const online = following.filter((u) => presenceOverrides.get(u.id) ?? u.isOnline);

  if (online.length === 0) return null;

  return (
    <div className={SCROLL_STRIP_CLASS}>
      {online.map((u) => (
        <Link key={u.id} href={`/profile/${u.username}`} className="flex shrink-0 flex-col items-center gap-1">
          <Avatar src={u.avatarUrl} alt={u.displayName} size="sm" isOnline />
          <span className="max-w-[56px] truncate text-center text-[11px] text-ink-dim">{u.displayName}</span>
        </Link>
      ))}
    </div>
  );
}
