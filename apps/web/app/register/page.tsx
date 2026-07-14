"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { GlassCard, Button } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { playSparkSound } from "@/lib/playSparkSound";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [justRegistered, setJustRegistered] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await api<{ accessToken: string; userId: string }>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, username, displayName, password }),
      });
      useAuthStore.setState({ accessToken: data.accessToken });
      const me = await api<any>("/users/me");
      useAuthStore.getState().setSession(data.accessToken, me);
      setJustRegistered(true);
      playSparkSound();
      setTimeout(() => router.push("/feed"), 1600);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <GlassCard glow className="w-full max-w-sm p-8">
        {justRegistered ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="flex flex-col items-center gap-3 py-10 text-center"
          >
            <span className="animate-spark-pulse text-5xl drop-shadow-[0_0_24px_rgba(255,165,0,0.7)]">
              ✨
            </span>
            <p className="font-display text-xl font-bold">Твоя іскра запалилася.</p>
            <p className="text-sm text-ink-dim">Ми надіслали лист для підтвердження email 📬</p>
          </motion.div>
        ) : (
          <>
            <h1 className="mb-1 font-display text-2xl font-bold">
              Реєстрація в <span className="text-spark">Iskra Hub</span>
            </h1>
            <p className="mb-6 text-sm text-ink-dim">Кожна велика історія починається з іскри ⚡️</p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <input
                type="text"
                placeholder="Як тебе звати (ім'я в профілі)"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
                maxLength={50}
                className="h-11 rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm"
              />
              <input
                type="text"
                placeholder="Username (лише латиниця, цифри, _)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                maxLength={20}
                pattern="[a-zA-Z0-9_]+"
                className="h-11 rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm"
              />
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-11 rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm"
              />
              <input
                type="password"
                placeholder="Пароль (мін. 8 символів)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                className="h-11 rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm"
              />

              {error && <p className="text-sm text-danger">{error}</p>}

              <Button type="submit" disabled={loading} className="mt-2">
                {loading ? "Реєстрація..." : "Зареєструватися"}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-ink-dim">
              Вже є акаунт?{" "}
              <Link href="/login" className="text-spark hover:underline">
                Увійти
              </Link>
            </p>
          </>
        )}
      </GlassCard>
    </main>
  );
}
