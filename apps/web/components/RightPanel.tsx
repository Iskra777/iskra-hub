"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GlassCard, Avatar } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { usePresenceStore } from "@/lib/presence-store";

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

export function RightPanel() {
  const username = useAuthStore((s) => s.user?.username);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [following, setFollowing] = useState<FollowedUser[]>([]);
  const presenceOverrides = usePresenceStore((s) => s.overrides);

  useEffect(() => {
    api<Topic[]>("/topics").then(setTopics).catch(() => {});
  }, []);

  useEffect(() => {
    if (!username) return;
    api<{ items: FollowedUser[] }>(`/users/${username}/following`)
      .then((data) => setFollowing(data.items))
      .catch(() => {});
  }, [username]);

  // Живой статус поверх изначально загруженного — реагирует на user:online/user:offline
  const online = following.filter((u) => presenceOverrides.get(u.id) ?? u.isOnline);

  return (
    <div className="flex flex-col gap-4">
      <GlassCard className="p-4">
        <h2 className="mb-3 font-display text-sm font-bold text-ink-dim">Теми</h2>
        <div className="flex flex-col gap-1">
          {topics.map((topic) => (
            <Link
              key={topic.id}
              href={`/feed?topic=${topic.slug}`}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-white/5"
            >
              <span>{topic.icon}</span>
              <span>{topic.name}</span>
            </Link>
          ))}
          {topics.length === 0 && <p className="text-sm text-ink-dim">Поки що немає тем</p>}
        </div>
      </GlassCard>

      <GlassCard className="p-4">
        <h2 className="mb-3 font-display text-sm font-bold text-ink-dim">Онлайн зараз</h2>
        <div className="flex flex-col gap-2">
          {online.map((u) => (
            <Link
              key={u.id}
              href={`/profile/${u.username}`}
              className="flex items-center gap-2.5 rounded-lg px-1 py-1 hover:bg-white/5"
            >
              <Avatar src={u.avatarUrl} alt={u.displayName} size="sm" isOnline />
              <span className="truncate text-sm">{u.displayName}</span>
            </Link>
          ))}
          {online.length === 0 && (
            <p className="text-sm text-ink-dim">Ніхто з підписок зараз не онлайн</p>
          )}
        </div>
      </GlassCard>
    </div>
  );
}
