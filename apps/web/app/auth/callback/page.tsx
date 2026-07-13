"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SparkLoader } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";

// Сюда редиректит бэкенд после успешного OAuth: #token=xxx
export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    async function finishLogin(token: string) {
      useAuthStore.setState({ accessToken: token });
      // Немедленно чистим URL — токен не должен оставаться в истории браузера
      window.history.replaceState(null, "", "/auth/callback");
      try {
        const me = await api<any>("/users/me");
        useAuthStore.getState().setSession(token, me);
        router.replace("/feed");
      } catch {
        router.replace("/login");
      }
    }

    const hash = window.location.hash;
    const token = new URLSearchParams(hash.replace("#", "")).get("token");

    if (token) {
      finishLogin(token);
    } else {
      router.replace("/login");
    }
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center">
      <SparkLoader size={64} />
    </main>
  );
}
