"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { Heart, MessageSquare, Pin } from "lucide-react";
import { GlassCard, Avatar } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { PollCard } from "./PollCard";

interface PostCardProps {
  post: {
    id: string;
    content: string;
    images: string[];
    isPinned: boolean;
    createdAt: string;
    author: { username: string; displayName: string; avatarUrl: string | null };
    topic?: { name: string; icon: string | null } | null;
    poll?: {
      id: string;
      question: string;
      options: Array<{
        id: string;
        text: string;
        votes: number;
        percentage: number;
        votedByViewer: boolean;
      }>;
    } | null;
    _count: { comments: number; likes: number };
  };
}

export function PostCard({ post }: PostCardProps) {
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(post._count.likes);

  async function handleLike() {
    // Оптимистичное обновление — не ждём ответа сервера, чтобы UI чувствовался мгновенным
    setLiked((prev) => !prev);
    setLikeCount((prev) => (liked ? prev - 1 : prev + 1));
    try {
      await api(`/posts/${post.id}/likes`, { method: "POST" });
    } catch {
      // Откатываем при ошибке
      setLiked((prev) => !prev);
      setLikeCount((prev) => (liked ? prev + 1 : prev - 1));
    }
  }

  return (
    <GlassCard hoverable className="p-5">
      {post.isPinned && (
        <div className="mb-3 flex items-center gap-1.5 text-xs text-spark">
          <Pin size={12} /> Закріплений пост
        </div>
      )}

      <div className="flex items-start gap-3">
        <Link href={`/profile/${post.author.username}`}>
          <motion.div whileHover={{ scale: 1.08 }} transition={{ duration: 0.15 }}>
            <Avatar src={post.author.avatarUrl} alt={post.author.displayName} size="md" />
          </motion.div>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Link href={`/profile/${post.author.username}`} className="font-medium hover:underline">
              {post.author.displayName}
            </Link>
            <span className="font-mono text-xs text-ink-dim">@{post.author.username}</span>
            {post.topic && (
              <span className="rounded-full bg-spark-dim px-2 py-0.5 text-xs text-spark">
                {post.topic.icon} {post.topic.name}
              </span>
            )}
          </div>

          <Link href={`/post/${post.id}`}>
            <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{post.content}</p>
          </Link>

          {post.images.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {post.images.map((url, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={url} alt="" className="rounded-xl border border-line object-cover" />
              ))}
            </div>
          )}

          {post.poll && (
            <>
              <p className="mt-3 text-sm font-medium">{post.poll.question}</p>
              <PollCard pollId={post.poll.id} initialOptions={post.poll.options} />
            </>
          )}

          <div className="mt-4 flex items-center gap-5 text-ink-dim">
            <motion.button
              onClick={handleLike}
              whileTap={{ scale: 0.8 }}
              className={`flex items-center gap-1.5 text-sm transition-colors hover:text-spark ${liked ? "text-spark" : ""}`}
            >
              <motion.span
                animate={liked ? { scale: [1, 1.3, 1] } : { scale: 1 }}
                transition={{ duration: 0.3 }}
              >
                <Heart size={16} fill={liked ? "currentColor" : "none"} />
              </motion.span>
              {likeCount}
            </motion.button>
            <Link href={`/post/${post.id}`} className="flex items-center gap-1.5 text-sm hover:text-ink">
              <MessageSquare size={16} />
              {post._count.comments}
            </Link>
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
