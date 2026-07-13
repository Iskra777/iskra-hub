import { create } from "zustand";

interface NotificationsState {
  unreadCount: number;
  setUnreadCount: (n: number) => void;
  increment: () => void;
}

export const useNotificationsStore = create<NotificationsState>((set) => ({
  unreadCount: 0,
  setUnreadCount: (unreadCount) => set({ unreadCount }),
  increment: () => set((s) => ({ unreadCount: s.unreadCount + 1 })),
}));
