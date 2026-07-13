"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Avatar, GlassCard, SparkLoader } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { useIsOnline } from "@/lib/presence-store";

export default function MessagesListPage() {
  const currentUser = useAuthStore((s) => s.user);
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<any[]>("/conversations").then((data) => {
      setConversations(data);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <SparkLoader size={56} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 font-display text-2xl font-bold">Повідомлення</h1>

      <div className="flex flex-col gap-2">
        {conversations.map((conv) => (
          <ConversationRow key={conv.id} conv={conv} currentUserId={currentUser?.id} />
        ))}
        {conversations.length === 0 && (
          <GlassCard className="p-8 text-center text-sm text-ink-dim">Поки що немає діалогів</GlassCard>
        )}
      </div>
    </div>
  );
}

function ConversationRow({ conv, currentUserId }: { conv: any; currentUserId?: string }) {
  // Точный фильтр — берём собеседника, исключая себя, а не первого попавшегося
  const other = conv.participants.find((p: any) => p.user.id !== currentUserId)?.user;
  const isOnline = useIsOnline(other?.id, other?.isOnline);
  const lastMessage = conv.messages[0];

  return (
    <Link href={`/messages/${conv.id}`}>
      <GlassCard className="flex items-center gap-3 p-3 hover:border-spark/30">
        <Avatar src={other?.avatarUrl} alt={other?.displayName ?? "?"} isOnline={isOnline} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between">
            <p className="truncate font-medium">{other?.displayName}</p>
            {conv.unreadCount > 0 && (
              <span className="rounded-full bg-spark px-2 py-0.5 text-xs font-semibold text-void">
                {conv.unreadCount}
              </span>
            )}
          </div>
          <p className="truncate text-sm text-ink-dim">{lastMessage?.content ?? "Немає повідомлень"}</p>
        </div>
      </GlassCard>
    </Link>
  );
}
