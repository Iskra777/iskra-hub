"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { GlassCard, Button, SparkLoader } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";

export default function AdminPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [stats, setStats] = useState<any>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [userSearch, setUserSearch] = useState("");
  const [userResults, setUserResults] = useState<any[]>([]);
  const [resetLinkByUser, setResetLinkByUser] = useState<Record<string, string>>({});
  const [copiedUserId, setCopiedUserId] = useState<string | null>(null);

  // Клиентская проверка — это UX-удобство, а не защита; реальная защита на бэке (RolesGuard)
  useEffect(() => {
    if (user && user.role !== "MODERATOR" && user.role !== "ADMIN") {
      router.replace("/feed");
    }
  }, [user, router]);

  async function loadAll() {
    setLoading(true);
    const [statsData, reportsData] = await Promise.all([
      api<any>("/admin/stats"),
      api<any[]>("/admin/reports"),
    ]);
    setStats(statsData);
    setReports(reportsData);
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleResolve(reportId: string, status: "RESOLVED" | "DISMISSED") {
    await api(`/admin/reports/${reportId}/resolve`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    loadAll();
  }

  async function handleBan(userId: string) {
    const reason = prompt("Причина блокування:");
    if (!reason) return;
    await api(`/admin/users/${userId}/ban`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
    loadAll();
  }

  async function handleSearchUsers(e: React.FormEvent) {
    e.preventDefault();
    if (!userSearch.trim()) {
      setUserResults([]);
      return;
    }
    const data = await api<{ items: any[] }>(`/admin/users?search=${encodeURIComponent(userSearch)}`);
    setUserResults(data.items);
  }

  // Тимчасовий обхід: поки в Resend не верифіковано домен, реальні листи йдуть лише
  // на пошту адміна — тож посилання генерується тут, щоб передати користувачу вручну
  async function handleGenerateResetLink(userId: string) {
    const result = await api<{ oauthOnly: boolean; provider?: string; resetUrl?: string }>(
      `/admin/users/${userId}/generate-reset-link`,
      { method: "POST" },
    );
    if (result.oauthOnly) {
      setResetLinkByUser((prev) => ({
        ...prev,
        [userId]: `Цей акаунт входить через ${result.provider === "GOOGLE" ? "Google" : "GitHub"} — посилання не потрібне`,
      }));
    } else if (result.resetUrl) {
      setResetLinkByUser((prev) => ({ ...prev, [userId]: result.resetUrl! }));
      // Clipboard API доступний лише в secure context (https або localhost) — на http
      // з телефону/LAN navigator.clipboard взагалі відсутній (undefined). Перевіряємо
      // явно: `?.` тут не годиться, бо мовчки "проковтне" відсутність API й ми покажемо
      // "скопійовано", хоча насправді нічого не скопіювалось
      if (navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(result.resetUrl);
          setCopiedUserId(userId);
        } catch {
          setCopiedUserId(null);
        }
      } else {
        setCopiedUserId(null);
      }
    }
  }

  if (loading || !stats) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <SparkLoader size={56} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="mb-6 font-display text-2xl font-bold">Адмін-панель</h1>

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { label: "Користувачі", value: stats.totalUsers },
          { label: "Пости", value: stats.totalPosts },
          { label: "Коментарі", value: stats.totalComments },
          { label: "Скарги в очікуванні", value: stats.pendingReports },
          { label: "Заблоковано", value: stats.bannedUsers },
          { label: "Нових за 7 днів", value: stats.newUsersLast7d },
        ].map((s) => (
          <GlassCard key={s.label} className="p-4">
            <p className="font-mono text-2xl font-bold text-spark">{s.value}</p>
            <p className="text-xs text-ink-dim">{s.label}</p>
          </GlassCard>
        ))}
      </div>

      <h2 className="mb-3 font-display text-lg font-semibold">Скарги в очікуванні</h2>
      <div className="flex flex-col gap-3">
        {reports.map((report) => (
          <GlassCard key={report.id} className="p-4">
            <p className="text-sm">
              <b>{report.reporter.displayName}</b> поскаржився на <b>{report.reportedUser.displayName}</b>{" "}
              (@{report.reportedUser.username})
            </p>
            <p className="mt-1 font-mono text-xs text-ink-dim">
              {report.targetType} · {report.reason}
            </p>
            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="outline" onClick={() => handleResolve(report.id, "DISMISSED")}>
                Відхилити
              </Button>
              <Button size="sm" variant="danger" onClick={() => handleBan(report.reportedUserId)}>
                Заблокувати
              </Button>
              <Button size="sm" onClick={() => handleResolve(report.id, "RESOLVED")}>
                Вирішено
              </Button>
            </div>
          </GlassCard>
        ))}
        {reports.length === 0 && (
          <GlassCard className="p-8 text-center text-sm text-ink-dim">Скарг немає ✨</GlassCard>
        )}
      </div>

      <h2 className="mb-3 mt-8 font-display text-lg font-semibold">Скидання пароля користувача</h2>
      <p className="mb-3 text-xs text-ink-dim">
        Поки домен у Resend не верифіковано, реальні листи йдуть лише на вашу пошту — для інших
        користувачів згенеруйте посилання тут і передайте вручну.
      </p>
      <form onSubmit={handleSearchUsers} className="mb-3 flex gap-2">
        <input
          value={userSearch}
          onChange={(e) => setUserSearch(e.target.value)}
          placeholder="Username або email..."
          className="h-11 flex-1 rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm"
        />
        <Button type="submit">Знайти</Button>
      </form>

      <div className="flex flex-col gap-3">
        {userResults.map((u) => (
          <GlassCard key={u.id} className="p-4">
            <p className="text-sm">
              <b>{u.displayName}</b> <span className="font-mono text-ink-dim">@{u.username}</span>
            </p>
            <p className="mt-0.5 text-xs text-ink-dim">{u.email}</p>

            <Button size="sm" variant="outline" className="mt-3" onClick={() => handleGenerateResetLink(u.id)}>
              Згенерувати посилання для скидання пароля
            </Button>

            {resetLinkByUser[u.id] && (
              <p className="mt-2 break-all rounded-lg bg-graphite p-2 font-mono text-xs text-spark">
                {resetLinkByUser[u.id]}
                {resetLinkByUser[u.id].startsWith("http") &&
                  (copiedUserId === u.id
                    ? " (скопійовано в буфер)"
                    : " (скопіюйте вручну — автокопіювання недоступне на цій сторінці)")}
              </p>
            )}
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
