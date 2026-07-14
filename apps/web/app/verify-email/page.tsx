"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { GlassCard, Button, SparkLoader } from "@iskra-hub/ui";
import { api } from "@/lib/api";

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center p-4">
          <SparkLoader size={56} />
        </main>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"loading" | "success" | "error">(token ? "loading" : "error");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    api("/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) })
      .then(() => setStatus("success"))
      .catch((err: any) => {
        setError(err.message);
        setStatus("error");
      });
  }, [token]);

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <GlassCard glow className="w-full max-w-sm p-8 text-center">
        {status === "loading" && (
          <div className="flex flex-col items-center gap-4 py-6">
            <SparkLoader size={48} />
            <p className="text-sm text-ink-dim">Підтверджуємо email...</p>
          </div>
        )}

        {status === "success" && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="flex flex-col items-center gap-3 py-6"
          >
            <span className="animate-spark-pulse text-5xl drop-shadow-[0_0_24px_rgba(255,165,0,0.7)]">
              ✨
            </span>
            <p className="font-display text-xl font-bold">Email підтверджено</p>
            <Link href="/feed" className="mt-2 w-full">
              <Button className="w-full">Перейти до стрічки</Button>
            </Link>
          </motion.div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-center gap-3 py-4">
            <h1 className="font-display text-xl font-bold">Посилання недійсне</h1>
            <p className="text-sm text-ink-dim">
              {token
                ? error ?? "Посилання для підтвердження недійсне або застаріло."
                : "У посиланні немає токена підтвердження."}{" "}
              Увійдіть в акаунт — там можна надіслати новий лист.
            </p>
            <Link href="/login" className="mt-2 w-full">
              <Button className="w-full">Увійти</Button>
            </Link>
          </div>
        )}
      </GlassCard>
    </main>
  );
}
