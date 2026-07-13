"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { GlassCard, Button, SparkLoader } from "@iskra-hub/ui";
import { api } from "@/lib/api";

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center p-4">
          <SparkLoader size={56} />
        </main>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError("Паролі не збігаються");
      return;
    }

    setLoading(true);
    try {
      await api("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, newPassword }),
      });
      setDone(true);
      setTimeout(() => router.push("/login"), 1600);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <GlassCard glow className="w-full max-w-sm p-8 text-center">
          <h1 className="mb-2 font-display text-xl font-bold">Посилання недійсне</h1>
          <p className="mb-5 text-sm text-ink-dim">
            У посиланні немає токена відновлення. Запросіть нове посилання ще раз.
          </p>
          <Link href="/forgot-password">
            <Button className="w-full">Запросити нове посилання</Button>
          </Link>
        </GlassCard>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <GlassCard glow className="w-full max-w-sm p-8">
        {done ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="flex flex-col items-center gap-3 py-10 text-center"
          >
            <span className="animate-spark-pulse text-5xl drop-shadow-[0_0_24px_rgba(255,165,0,0.7)]">
              ✨
            </span>
            <p className="font-display text-xl font-bold">Пароль оновлено</p>
          </motion.div>
        ) : (
          <>
            <h1 className="mb-1 font-display text-2xl font-bold">Новий пароль</h1>
            <p className="mb-6 text-sm text-ink-dim">Придумайте новий пароль для входу</p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <input
                type="password"
                placeholder="Новий пароль (мін. 8 символів)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                className="h-11 rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm"
              />
              <input
                type="password"
                placeholder="Повторіть пароль"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                className="h-11 rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm"
              />

              {error && <p className="text-sm text-danger">{error}</p>}

              <Button type="submit" disabled={loading} className="mt-2">
                {loading ? "Збереження..." : "Зберегти новий пароль"}
              </Button>
            </form>
          </>
        )}
      </GlassCard>
    </main>
  );
}
