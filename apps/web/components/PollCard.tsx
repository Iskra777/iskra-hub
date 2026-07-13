"use client";

import { useState } from "react";
import { api } from "@/lib/api";

interface PollOption {
  id: string;
  text: string;
  votes: number;
  percentage: number;
  votedByViewer: boolean;
}

export function PollCard({ pollId, initialOptions }: { pollId: string; initialOptions: PollOption[] }) {
  const [options, setOptions] = useState(initialOptions);
  const hasVoted = options.some((o) => o.votedByViewer);

  async function handleVote(optionId: string) {
    const result = await api<{ options: PollOption[] }>(`/polls/${pollId}/vote`, {
      method: "POST",
      body: JSON.stringify({ optionId }),
    });
    setOptions(result.options);
  }

  return (
    <div className="mt-3 flex flex-col gap-2">
      {options.map((opt) => (
        <button
          key={opt.id}
          onClick={() => handleVote(opt.id)}
          className="relative overflow-hidden rounded-xl border border-line bg-graphite px-4 py-2.5 text-left text-sm transition-colors hover:border-spark/40"
        >
          {hasVoted && (
            <div
              className="absolute inset-y-0 left-0 bg-spark-dim transition-all"
              style={{ width: `${opt.percentage}%` }}
            />
          )}
          <div className="relative flex items-center justify-between">
            <span className={opt.votedByViewer ? "font-medium text-spark" : ""}>{opt.text}</span>
            {hasVoted && <span className="font-mono text-xs text-ink-dim">{opt.percentage}%</span>}
          </div>
        </button>
      ))}
    </div>
  );
}
