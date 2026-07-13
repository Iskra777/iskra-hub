"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { GlassCard, Button } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [justLoggedIn, setJustLoggedIn] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await api<{ accessToken: string; userId: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      useAuthStore.setState({ accessToken: data.accessToken });
      const me = await api<any>("/users/me");
      useAuthStore.getState().setSession(data.accessToken, me);
      setJustLoggedIn(true);
      setTimeout(() => router.push("/feed"), 650);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  }

  const API_URL = process.env.NEXT_PUBLIC_API_URL;

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <GlassCard glow className="w-full max-w-sm p-8">
        <h1 className="mb-6 flex items-center gap-2 font-display text-2xl font-bold">
          Вхід до <span className="text-spark">Iskra Hub</span>
          <motion.span
            className="inline-block"
            animate={
              justLoggedIn
                ? {
                    scale: [1, 1.5, 1],
                    rotate: [0, -10, 10, 0],
                    filter: [
                      "drop-shadow(0 0 0px rgba(255,165,0,0))",
                      "drop-shadow(0 0 20px rgba(255,165,0,0.9))",
                      "drop-shadow(0 0 0px rgba(255,165,0,0))",
                    ],
                  }
                : { scale: 1, rotate: 0, filter: "drop-shadow(0 0 0px rgba(255,165,0,0))" }
            }
            transition={{ duration: 0.65, ease: "easeOut" }}
          >
            ⚡
          </motion.span>
        </h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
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
            placeholder="Пароль"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="h-11 rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm"
          />

          <Link href="/forgot-password" className="-mt-1 text-right text-sm text-spark hover:underline">
            Забули пароль?
          </Link>

          {error && <p className="text-sm text-danger">{error}</p>}

          <Button type="submit" disabled={loading} className="mt-2">
            {loading ? "Вхід..." : "Увійти"}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-line" />
          <span className="text-xs text-ink-dim">або</span>
          <div className="h-px flex-1 bg-line" />
        </div>

        <div className="flex flex-col gap-2">
          <a href={`${API_URL}/auth/google`}>
            <Button variant="outline" className="w-full">Продовжити з Google</Button>
          </a>
          <a href={`${API_URL}/auth/github`}>
            <Button variant="outline" className="w-full">Продовжити з GitHub</Button>
          </a>
        </div>

        <p className="mt-5 text-center text-sm text-ink-dim">
          Немає акаунта?{" "}
          <Link href="/register" className="text-spark hover:underline">
            Зареєструватися
          </Link>
        </p>
      </GlassCard>
    </main>
  );
}
