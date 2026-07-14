"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { MapPin, Calendar, Cake, LogOut, MessageCircle } from "lucide-react";
import { Avatar, Button, SparkLoader } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { disconnectSocket } from "@/lib/socket";
import { useIsOnline } from "@/lib/presence-store";
import { countryCodeToFlag, countryCodeToName } from "@/lib/country";
import { PostCard } from "@/components/PostCard";
import { ProfileInfoSection } from "@/components/ProfileInfoSection";
import { EmptyState } from "@/components/EmptyState";

const JOIN_DATE_FORMAT = new Intl.DateTimeFormat("uk", { month: "long", year: "numeric" });
const BIRTH_DATE_FORMAT = new Intl.DateTimeFormat("uk", { day: "numeric", month: "long", year: "numeric" });

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const currentUser = useAuthStore((s) => s.user);
  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [messaging, setMessaging] = useState(false);
  const isOnline = useIsOnline(profile?.id, profile?.isOnline);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    async function load() {
      setLoading(true);
      const profileData = await api<any>(`/users/${username}`);
      setProfile(profileData);
      const postsData = await api<any[]>(`/posts/user/${profileData.id}`);
      setPosts(postsData);
      setLoading(false);
    }
    load();
  }, [username]);

  async function handleFollowToggle() {
    if (!profile) return;
    const endpoint = profile.isFollowedByViewer ? "unfollow" : "follow";
    await api(`/users/${username}/${endpoint}`, { method: "POST" });
    setProfile((prev: any) => ({ ...prev, isFollowedByViewer: !prev.isFollowedByViewer }));
  }

  async function handleMessage() {
    setMessaging(true);
    try {
      const conversation = await api<{ id: string }>(`/conversations/with/${username}`, {
        method: "POST",
      });
      router.push(`/messages/${conversation.id}`);
    } finally {
      setMessaging(false);
    }
  }

  async function handleLogout() {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      // навіть якщо запит не вдався (наприклад, немає мережі) — все одно виходимо локально
    }
    disconnectSocket();
    useAuthStore.getState().clearSession();
    router.push("/login");
  }

  if (loading || !profile) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <SparkLoader size={56} />
      </div>
    );
  }

  const isOwnProfile = currentUser?.username === username;

  const joinDate = JOIN_DATE_FORMAT.format(new Date(profile.createdAt));

  return (
    <div className="relative mx-auto max-w-2xl px-4 py-6">
      {/* Амбієнтне світіння бренду за Hero — акцент без нових кольорів/токенів */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-16 -top-16 -z-10 h-72 w-72 bg-spark-glow blur-3xl sm:h-96 sm:w-96"
      />

      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      >
        <div className="relative h-40 overflow-hidden rounded-2xl border border-line bg-graphite sm:h-52 md:h-64">
          <div
            className="h-full w-full bg-cover bg-center"
            style={profile.bannerUrl ? { backgroundImage: `url(${profile.bannerUrl})` } : undefined}
          />
          {/* Плавный переход обложки в фон страницы — вместо жёсткого обреза */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-void via-void/0 to-void/0" />
        </div>

        <div className="-mt-14 flex items-end justify-between px-4 sm:-mt-16">
          <motion.div whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }} transition={{ duration: 0.2 }}>
            <Avatar
              src={profile.avatarUrl}
              alt={profile.displayName}
              size="xl"
              isOnline={isOnline}
              className="border-4 border-void"
            />
          </motion.div>
          {isOwnProfile ? (
            <div className="flex items-center gap-2">
              <Link href="/settings/profile">
                <Button variant="outline">Редагувати профіль</Button>
              </Link>
              <Button variant="outline" aria-label="Вийти" title="Вийти" onClick={handleLogout}>
                <LogOut size={16} />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="outline" aria-label="Написати" title="Написати" disabled={messaging} onClick={handleMessage}>
                <MessageCircle size={16} />
              </Button>
              <Button variant={profile.isFollowedByViewer ? "outline" : "primary"} onClick={handleFollowToggle}>
                {profile.isFollowedByViewer ? "Відписатись" : "Підписатись"}
              </Button>
            </div>
          )}
        </div>

        <div className="mt-4 px-4">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-xl font-bold">{profile.displayName}</h1>
            {profile.isFriend && (
              <span className="rounded-full bg-spark-dim px-2 py-0.5 text-xs font-medium text-spark-soft">
                🤝 Друзі
              </span>
            )}
          </div>
          <p className="font-mono text-sm text-ink-dim">@{profile.username}</p>
          {profile.bio && <p className="mt-2 text-sm">{profile.bio}</p>}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-dim">
            {(profile.country || profile.city) && (
              <span className="flex items-center gap-1.5">
                <MapPin size={15} />
                {profile.country && `${countryCodeToFlag(profile.country)} ${countryCodeToName(profile.country)}`}
                {profile.country && profile.city && ", "}
                {profile.city}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Calendar size={15} />
              Приєднався: {joinDate}
            </span>
            {profile.birthDate && (
              <span className="flex items-center gap-1.5">
                <Cake size={15} />
                {BIRTH_DATE_FORMAT.format(new Date(profile.birthDate))}
              </span>
            )}
          </div>

          <div className="mt-3 flex gap-4 text-sm text-ink-dim">
            <span>
              <b className="text-ink">{profile._count.posts}</b> постів
            </span>
            <span>
              <b className="text-ink">{profile._count.followers}</b> підписників
            </span>
            <span>
              <b className="text-ink">{profile._count.following}</b> підписок
            </span>
          </div>
        </div>
      </motion.div>

      <div className="mt-6 px-4">
        <ProfileInfoSection profile={profile} />
      </div>

      <div className="mt-6 flex flex-col gap-3 px-4">
        {posts.map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
        {posts.length === 0 && isOwnProfile && (
          <EmptyState
            title="У вас ще немає постів"
            description="Поділіться першою думкою — вона з'явиться тут і в стрічці."
            actionLabel="Створити перший пост"
            onAction={() => router.push("/feed")}
          />
        )}
        {posts.length === 0 && !isOwnProfile && (
          <EmptyState title="Поки що немає постів" description={`${profile.displayName} ще нічого не публікував(ла).`} />
        )}
      </div>
    </div>
  );
}
