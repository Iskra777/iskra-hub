"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Avatar, Button, SparkLoader } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { getSocket } from "@/lib/socket";

const TYPING_STOP_DELAY = 2000;

export default function ConversationPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const { accessToken, user } = useAuthStore();
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [otherIsTyping, setOtherIsTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingStopTimeout = useRef<ReturnType<typeof setTimeout>>();
  const otherTypingTimeout = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    async function load() {
      const data = await api<{ items: any[] }>(`/conversations/${conversationId}/messages`);
      setMessages(data.items);
      setLoading(false);
    }
    load();
  }, [conversationId]);

  // Подписка на новые сообщения через сокет
  useEffect(() => {
    if (!accessToken) return;
    const socket = getSocket(accessToken);

    socket.emit("conversation:join", { conversationId });
    socket.emit("conversation:markRead", { conversationId });

    function handleNewMessage(message: any) {
      if (message.conversationId === conversationId) {
        setMessages((prev) => [...prev, message]);
      }
    }
    socket.on("message:new", handleNewMessage);

    // Индикатор "печатає..." — сервер уже исключает отправителя из рассылки,
    // поэтому любое событие здесь означает именно собеседника
    function handleTypingStart(data: { conversationId: string }) {
      if (data.conversationId !== conversationId) return;
      setOtherIsTyping(true);
      clearTimeout(otherTypingTimeout.current);
      // Подстраховка на случай, если typing:stop потеряется (напр. разрыв соединения)
      otherTypingTimeout.current = setTimeout(() => setOtherIsTyping(false), TYPING_STOP_DELAY + 1000);
    }
    function handleTypingStop(data: { conversationId: string }) {
      if (data.conversationId !== conversationId) return;
      clearTimeout(otherTypingTimeout.current);
      setOtherIsTyping(false);
    }
    socket.on("typing:start", handleTypingStart);
    socket.on("typing:stop", handleTypingStop);

    return () => {
      socket.emit("conversation:leave", { conversationId });
      socket.off("message:new", handleNewMessage);
      socket.off("typing:start", handleTypingStart);
      socket.off("typing:stop", handleTypingStop);
      clearTimeout(otherTypingTimeout.current);
      clearTimeout(typingStopTimeout.current);
      setOtherIsTyping(false);
    };
  }, [conversationId, accessToken]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleTextChange(value: string) {
    setText(value);
    if (!accessToken) return;
    const socket = getSocket(accessToken);

    // Шлём typing:start сразу, а typing:stop — только после паузы в наборе текста,
    // чтобы не заваливать сокет событием на каждое нажатие клавиши
    if (!typingStopTimeout.current) {
      socket.emit("typing:start", { conversationId });
    }
    clearTimeout(typingStopTimeout.current);
    typingStopTimeout.current = setTimeout(() => {
      socket.emit("typing:stop", { conversationId });
      typingStopTimeout.current = undefined;
    }, TYPING_STOP_DELAY);
  }

  async function handleSend() {
    if (!text.trim()) return;
    const content = text;
    setText("");

    if (accessToken) {
      clearTimeout(typingStopTimeout.current);
      typingStopTimeout.current = undefined;
      getSocket(accessToken).emit("typing:stop", { conversationId });
    }

    // Не добавляем сообщение в стейт вручную — оно придёт обратно через сокет
    // (гарантирует, что у отправителя и получателя одинаковые данные из БД)
    await api(`/conversations/${conversationId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content }),
    });
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <SparkLoader size={56} />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-3">
          {messages.map((msg) => {
            const isMine = msg.senderId === user?.id;
            return (
              <div key={msg.id} className={`flex gap-2 ${isMine ? "flex-row-reverse" : ""}`}>
                <Avatar src={msg.sender.avatarUrl} alt={msg.sender.displayName} size="sm" />
                <div
                  className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm ${
                    isMine ? "bg-spark-gradient text-void" : "border border-line bg-graphite"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-line p-4">
        <div className="mx-auto max-w-2xl">
          {otherIsTyping && (
            <p className="mb-1.5 font-mono text-xs text-ink-dim">Співрозмовник друкує...</p>
          )}
          <div className="flex gap-2">
            <input
              value={text}
              onChange={(e) => handleTextChange(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="Написати повідомлення..."
              className="h-11 flex-1 rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm"
            />
            <Button onClick={handleSend} disabled={!text.trim()}>
              Надіслати
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
