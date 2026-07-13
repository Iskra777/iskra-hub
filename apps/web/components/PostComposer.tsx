"use client";

import { useState } from "react";
import { GlassCard, Button, Avatar } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";

export function PostComposer({ onPosted }: { onPosted: () => void }) {
  const user = useAuthStore((s) => s.user);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    if (!content.trim()) return;
    setLoading(true);
    try {
      await api("/posts", { method: "POST", body: JSON.stringify({ content }) });
      setContent("");
      onPosted();
    } finally {
      setLoading(false);
    }
  }

  return (
    <GlassCard className="p-4">
      <div className="flex gap-3">
        <Avatar src={user?.avatarUrl} alt={user?.displayName ?? "?"} size="md" />
        <textarea
          id="post-composer-textarea"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Що нового?"
          rows={3}
          className="flex-1 resize-none bg-transparent text-base outline-none placeholder:text-ink-dim sm:text-sm"
        />
      </div>
      <div className="mt-3 flex justify-end">
        <Button size="sm" disabled={loading || !content.trim()} onClick={handleSubmit}>
          Опублікувати
        </Button>
      </div>
    </GlassCard>
  );
}
