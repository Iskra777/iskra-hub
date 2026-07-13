"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Avatar, GlassCard, SparkLoader } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { useNotificationsStore } from "@/lib/notifications-store";
import { getSocket } from "@/lib/socket";

const TYPE_LABELS: Record<string, string> = {
  LIKE: "вподобав ваш пост",
  COMMENT: "прокоментував ваш пост",
  FOLLOW: "підписався на вас",
  MENTION: "згадав вас",
  ACHIEVEMENT: "Нове досягнення розблоковано! ⚡",
  SYSTEM: "Системне повідомлення",
};

export default function NotificationsPage() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const data = await api<{ items: any[] }>("/notifications");
      setItems(data.items);
      setLoading(false);
      await api("/notifications/read-all", { method: "PATCH" });
      // Открыли страницу — бейдж в сайдбаре тоже сбрасываем
      useNotificationsStore.getState().setUnreadCount(0);
    }
    load();
  }, []);

  // Новые сповіщення добавляем в начало списка сразу, не дожидаясь перезагрузки
  useEffect(() => {
    if (!accessToken) return;
    const socket = getSocket(accessToken);

    function handleNewNotification(notification: any) {
      setItems((prev) => [notification, ...prev]);
    }
    socket.on("notification:new", handleNewNotification);

    return () => {
      socket.off("notification:new", handleNewNotification);
    };
  }, [accessToken]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <SparkLoader size={56} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 font-display text-2xl font-bold">Сповіщення</h1>

      <div className="flex flex-col gap-2">
        {items.map((n) => (
          <GlassCard key={n.id} className={`flex items-center gap-3 p-3 ${!n.isRead ? "border-spark/30" : ""}`}>
            {n.actor ? (
              <Link href={`/profile/${n.actor.username}`}>
                <Avatar src={n.actor.avatarUrl} alt={n.actor.displayName} size="sm" />
              </Link>
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-spark-dim text-sm">⚡</div>
            )}
            <p className="text-sm">
              {n.actor && <b>{n.actor.displayName}</b>} {TYPE_LABELS[n.type] ?? n.type}
            </p>
          </GlassCard>
        ))}
        {items.length === 0 && (
          <GlassCard className="p-8 text-center text-sm text-ink-dim">Сповіщень поки немає</GlassCard>
        )}
      </div>
    </div>
  );
}
