"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Avatar, GlassCard } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useIsOnline } from "@/lib/presence-store";
import { IskraEasterEgg } from "@/components/IskraEasterEgg";
import { playSparkSound } from "@/lib/playSparkSound";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [searched, setSearched] = useState(false);
  const [showEasterEgg, setShowEasterEgg] = useState(false);
  // Щоб анімація не спрацьовувала повторно на кожен ре-рендер, поки поле лишається "iskra"
  const easterEggFiredRef = useRef(false);

  async function handleSearch(value: string) {
    setQuery(value);

    if (value.trim().toLowerCase() === "iskra") {
      if (!easterEggFiredRef.current) {
        easterEggFiredRef.current = true;
        setShowEasterEgg(true);
        playSparkSound();
      }
    } else {
      easterEggFiredRef.current = false;
    }

    if (!value.trim()) {
      setResults([]);
      setSearched(false);
      return;
    }
    const data = await api<any[]>(`/users/search?q=${encodeURIComponent(value)}`);
    setResults(data);
    setSearched(true);
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <IskraEasterEgg show={showEasterEgg} onDone={() => setShowEasterEgg(false)} />
      <h1 className="mb-4 font-display text-2xl font-bold">Пошук</h1>

      <input
        value={query}
        onChange={(e) => handleSearch(e.target.value)}
        placeholder="Знайти користувача за нікнеймом..."
        className="mb-4 h-11 w-full rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm"
      />

      <div className="flex flex-col gap-2">
        {results.map((u) => (
          <SearchResultRow key={u.id} user={u} />
        ))}
        {searched && results.length === 0 && (
          <GlassCard className="p-8 text-center text-sm text-ink-dim">Нічого не знайдено</GlassCard>
        )}
      </div>
    </div>
  );
}

function SearchResultRow({ user }: { user: any }) {
  const isOnline = useIsOnline(user.id, user.isOnline);

  return (
    <Link href={`/profile/${user.username}`}>
      <GlassCard className="flex items-center gap-3 p-3 hover:border-spark/30">
        <Avatar src={user.avatarUrl} alt={user.displayName} isOnline={isOnline} />
        <div>
          <p className="text-sm font-medium">{user.displayName}</p>
          <p className="font-mono text-xs text-ink-dim">@{user.username}</p>
        </div>
      </GlassCard>
    </Link>
  );
}
