"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Home, Users, MessageCircle, Bell, Search, Bookmark, Shield, X, type LucideIcon } from "lucide-react";
import { Avatar } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { getSocket } from "@/lib/socket";
import { usePresenceStore } from "@/lib/presence-store";
import { useNotificationsStore } from "@/lib/notifications-store";
import { RightPanel } from "./RightPanel";

const NAV_ITEMS = [
  { href: "/feed", label: "Стрічка", icon: Home },
  { href: "/friends", label: "Друзі", icon: Users },
  { href: "/messages", label: "Повідомлення", icon: MessageCircle },
  { href: "/notifications", label: "Сповіщення", icon: Bell },
  { href: "/bookmarks", label: "Закладки", icon: Bookmark },
  { href: "/search", label: "Пошук", icon: Search },
];

// Електрична хвиля, що пробігає по іконці — сигнал живого приходу повідомлення
function NavIcon({
  icon: Icon,
  size,
  className,
  waving,
}: {
  icon: LucideIcon;
  size: number;
  className?: string;
  waving: boolean;
}) {
  return (
    <span className="relative inline-block overflow-hidden leading-none">
      <Icon size={size} className={className} />
      {waving && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-spark to-transparent"
          style={{ mixBlendMode: "screen" }}
          initial={{ x: "-120%" }}
          animate={{ x: "120%" }}
          transition={{ duration: 0.65, ease: "easeInOut" }}
        />
      )}
    </span>
  );
}

// Ненав'язливий банер для непідтвердженого email — ховається на сесію (не назавжди),
// щоб не дратувати, але нагадати про себе знову після перезавантаження сторінки
function EmailVerificationBanner() {
  const [dismissed, setDismissed] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleResend() {
    setSending(true);
    try {
      await api("/auth/resend-verification", { method: "POST" });
      setSent(true);
    } catch {
      // не критично для банера — throttle чи мережева помилка, просто мовчимо
    } finally {
      setSending(false);
    }
  }

  if (dismissed) return null;

  return (
    <div className="flex items-center justify-between gap-3 border-b border-spark/20 bg-spark-dim px-4 py-2.5 text-sm">
      <span className="text-ink">
        {sent ? "Лист надіслано — перевірте пошту 📬" : "Підтвердіть свій email, щоб убезпечити акаунт."}
      </span>
      <div className="flex shrink-0 items-center gap-3">
        {!sent && (
          <button
            onClick={handleResend}
            disabled={sending}
            className="font-medium text-spark hover:underline disabled:opacity-50"
          >
            {sending ? "Надсилання..." : "Надіслати лист"}
          </button>
        )}
        <button onClick={() => setDismissed(true)} aria-label="Закрити" className="text-ink-dim hover:text-ink">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { accessToken, user, isInitializing, setSession, setInitializing } = useAuthStore();

  // При маунте пытаемся восстановить сессию через refresh token (httpOnly cookie)
  useEffect(() => {
    async function restoreSession() {
      try {
        const data = await api<{ accessToken: string; userId: string }>("/auth/refresh", {
          method: "POST",
        });
        useAuthStore.setState({ accessToken: data.accessToken });
        const me = await api<any>("/users/me");
        setSession(data.accessToken, me);
      } catch {
        router.replace("/login");
      } finally {
        setInitializing(false);
      }
    }
    if (!accessToken) restoreSession();
    else setInitializing(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Подключаем сокет один раз на всё дерево авторизованных страниц
  useEffect(() => {
    if (!accessToken) return;
    getSocket(accessToken);
  }, [accessToken]);

  // Живой статус онлайн/офлайн — общий на всё приложение, не привязан к конкретной странице
  useEffect(() => {
    if (!accessToken) return;
    const socket = getSocket(accessToken);

    function handleOnline({ userId }: { userId: string }) {
      usePresenceStore.getState().setOnline(userId);
    }
    function handleOffline({ userId }: { userId: string }) {
      usePresenceStore.getState().setOffline(userId);
    }
    socket.on("user:online", handleOnline);
    socket.on("user:offline", handleOffline);

    return () => {
      socket.off("user:online", handleOnline);
      socket.off("user:offline", handleOffline);
    };
  }, [accessToken]);

  // Хвиля на іконці "Повідомлення" — короткий візуальний відгук на кожне нове повідомлення,
  // незалежно від того, чи відкритий саме цей діалог
  const [messageWave, setMessageWave] = useState(false);
  useEffect(() => {
    if (!accessToken) return;
    const socket = getSocket(accessToken);
    function handleIncomingMessage() {
      setMessageWave(true);
      setTimeout(() => setMessageWave(false), 700);
    }
    socket.on("message:incoming", handleIncomingMessage);
    return () => {
      socket.off("message:incoming", handleIncomingMessage);
    };
  }, [accessToken]);

  // Счётчик непрочитанных сповіщень — начальное значение + живые приросты через сокет
  const unreadCount = useNotificationsStore((s) => s.unreadCount);
  useEffect(() => {
    if (!accessToken) return;
    api<{ count: number }>("/notifications/unread-count")
      .then((data) => useNotificationsStore.getState().setUnreadCount(data.count))
      .catch(() => {});

    const socket = getSocket(accessToken);
    function handleNewNotification() {
      useNotificationsStore.getState().increment();
    }
    socket.on("notification:new", handleNewNotification);

    return () => {
      socket.off("notification:new", handleNewNotification);
    };
  }, [accessToken]);

  const isStaff = user?.role === "MODERATOR" || user?.role === "ADMIN";

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="font-mono text-sm text-ink-dim">Завантаження...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      {/* Мобільний верхній бар — лого + профіль/модерація, тільки <md. Fixed, а не sticky: інакше стає flex-елементом кореневого ряду і ламає layout сайдбару */}
      <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between border-b border-line bg-void/80 px-4 py-3 backdrop-blur md:hidden">
        <Link href="/feed" className="font-display text-lg font-bold">
          Iskra <span className="text-spark">⚡</span>
        </Link>
        <div className="flex items-center gap-3">
          {isStaff && (
            <Link
              href="/admin"
              className={`rounded-lg p-1.5 transition-colors hover:bg-white/5 ${
                pathname.startsWith("/admin") ? "text-spark" : "text-ink-dim"
              }`}
            >
              <Shield size={20} />
            </Link>
          )}
          {user && (
            <Link href={`/profile/${user.username}`}>
              <Avatar src={user.avatarUrl} alt={user.displayName} size="sm" />
            </Link>
          )}
        </div>
      </header>

      {/* Десктоп/планшет сайдбар — рейка з іконками на md, повна панель з підписами на lg+ */}
      <aside className="sticky top-0 hidden h-screen shrink-0 flex-col gap-1 border-r border-line p-4 md:flex md:w-20 lg:w-64">
        <Link href="/feed" className="mb-6 flex items-center justify-center px-2 font-display text-xl font-bold lg:justify-start">
          <span className="lg:hidden">⚡</span>
          <span className="hidden lg:inline">
            Iskra <span className="text-spark">⚡</span>
          </span>
        </Link>

        {NAV_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col gap-1.5 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/5"
            >
              <span
                className={`flex items-center justify-center gap-3 text-sm lg:justify-start ${
                  isActive ? "text-spark" : "text-ink"
                }`}
              >
                <span className="relative">
                  <NavIcon icon={Icon} size={20} waving={item.href === "/messages" && messageWave} />
                  {item.href === "/notifications" && unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-spark lg:hidden" />
                  )}
                </span>
                <span className="hidden lg:inline">{item.label}</span>
                {item.href === "/notifications" && unreadCount > 0 && (
                  <span className="hidden rounded-full bg-spark px-1.5 py-0.5 text-xs font-semibold leading-none text-void lg:inline-block">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </span>
              {/* Сигнатурный элемент бренда — "заряжающаяся" линия под активным пунктом */}
              {isActive && <div className="charge-indicator hidden ml-8 lg:block" />}
            </Link>
          );
        })}

        {isStaff && (
          <Link
            href="/admin"
            className="flex flex-col gap-1.5 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/5"
          >
            <span
              className={`flex items-center justify-center gap-3 text-sm lg:justify-start ${
                pathname.startsWith("/admin") ? "text-spark" : "text-ink"
              }`}
            >
              <Shield size={20} />
              <span className="hidden lg:inline">Модерація</span>
            </span>
            {pathname.startsWith("/admin") && <div className="charge-indicator hidden ml-8 lg:block" />}
          </Link>
        )}

        {user && (
          <Link
            href={`/profile/${user.username}`}
            className="mt-auto flex items-center justify-center gap-3 rounded-xl border border-line p-2.5 hover:bg-white/5 lg:justify-start"
          >
            <Avatar src={user.avatarUrl} alt={user.displayName} size="sm" />
            <div className="hidden min-w-0 lg:block">
              <p className="truncate text-sm font-medium">{user.displayName}</p>
              <p className="truncate font-mono text-xs text-ink-dim">@{user.username}</p>
            </div>
          </Link>
        )}
      </aside>

      {/* min-w-0: без цього flex-елемент не стискається під ширину дочірніх overflow-x-auto стрічок (теми/онлайн на мобільному) і тягне за собою горизонтальний скрол усієї сторінки */}
      <main className="min-w-0 flex-1 border-r border-line pb-20 pt-14 md:pb-0 md:pt-0">
        {user && !user.emailVerifiedAt && <EmailVerificationBanner />}
        {children}
      </main>

      <aside className="hidden w-80 shrink-0 p-4 lg:block">
        <RightPanel />
      </aside>

      {/* Мобільна нижня таб-бар навігація, тільки <md */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-line bg-void/90 px-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 backdrop-blur md:hidden">
        {NAV_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 transition-colors"
            >
              <span className={`h-0.5 w-5 rounded-full transition-colors ${isActive ? "bg-spark" : "bg-transparent"}`} />
              <span className="relative">
                <NavIcon
                  icon={Icon}
                  size={22}
                  className={isActive ? "text-spark" : "text-ink-dim"}
                  waving={item.href === "/messages" && messageWave}
                />
                {item.href === "/notifications" && unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-spark" />
                )}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
