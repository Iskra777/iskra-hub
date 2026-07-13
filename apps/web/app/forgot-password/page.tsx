"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { GlassCard, Button } from "@iskra-hub/ui";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setSent(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <GlassCard glow className="w-full max-w-sm p-8">
        {sent ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="flex flex-col items-center gap-3 py-6 text-center"
          >
            <span className="text-4xl">✨</span>
            <p className="font-display text-lg font-bold">Перевірте пошту</p>
            <p className="text-sm text-ink-dim">
              Якщо email <span className="text-ink">{email}</span> зареєстрований — ми надіслали лист
              з посиланням для відновлення пароля. Воно дійсне протягом години.
            </p>
            <Link href="/login" className="mt-3 text-sm text-spark hover:underline">
              Повернутися до входу
            </Link>
          </motion.div>
        ) : (
          <>
            <h1 className="mb-1 font-display text-2xl font-bold">Відновлення пароля</h1>
            <p className="mb-6 text-sm text-ink-dim">
              Вкажіть email, і ми надішлемо посилання для скидання пароля
            </p>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-11 rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm"
              />

              {error && <p className="text-sm text-danger">{error}</p>}

              <Button type="submit" disabled={loading} className="mt-2">
                {loading ? "Надсилання..." : "Надіслати посилання"}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-ink-dim">
              Згадали пароль?{" "}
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
