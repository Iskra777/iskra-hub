"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Users, MessageCircle } from "lucide-react";
import { Avatar, Button, GlassCard, SparkLoader } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useIsOnline } from "@/lib/presence-store";
import { EmptyState } from "@/components/EmptyState";

export default function FriendsPage() {
  const router = useRouter();
  const [friends, setFriends] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [messagingId, setMessagingId] = useState<string | null>(null);

  useEffect(() => {
    api<{ items: any[] }>("/friends")
      .then((data) => setFriends(data.items))
      .finally(() => setLoading(false));
  }, []);

  async function handleMessage(username: string, userId: string) {
    setMessagingId(userId);
    try {
      const conversation = await api<{ id: string }>(`/conversations/with/${username}`, {
        method: "POST",
      });
      router.push(`/messages/${conversation.id}`);
    } finally {
      setMessagingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <SparkLoader size={56} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 font-display text-2xl font-bold">Друзі</h1>

      <div className="flex flex-col gap-2">
        {friends.map((friend) => (
          <FriendRow
            key={friend.id}
            friend={friend}
            onMessage={() => handleMessage(friend.username, friend.id)}
            messaging={messagingId === friend.id}
          />
        ))}

        {friends.length === 0 && (
          <EmptyState
            icon={<Users size={24} />}
            title="Поки що немає друзів"
            description="Друг з'являється, коли ви підписані одне на одного. Знайдіть цікавих людей і підпишіться першими!"
            actionLabel="Знайти людей"
            onAction={() => router.push("/search")}
          />
        )}
      </div>
    </div>
  );
}

function FriendRow({
  friend,
  onMessage,
  messaging,
}: {
  friend: any;
  onMessage: () => void;
  messaging: boolean;
}) {
  const isOnline = useIsOnline(friend.id, friend.isOnline);

  return (
    <GlassCard className="flex items-center gap-3 p-3 hover:border-spark/30">
      <Link href={`/profile/${friend.username}`} className="flex min-w-0 flex-1 items-center gap-3">
        <Avatar src={friend.avatarUrl} alt={friend.displayName} isOnline={isOnline} />
        <div className="min-w-0">
          <p className="truncate font-medium">{friend.displayName}</p>
          <p className="truncate font-mono text-xs text-ink-dim">@{friend.username}</p>
        </div>
      </Link>
      <Button size="sm" variant="outline" disabled={messaging} onClick={onMessage}>
        <MessageCircle size={16} />
      </Button>
    </GlassCard>
  );
}
