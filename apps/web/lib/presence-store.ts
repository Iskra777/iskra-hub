import { create } from "zustand";

interface PresenceState {
  // Explicit online/offline overrides, полученные через сокет с момента подключения.
  // Нет записи для userId — значит, живого события ещё не было, используем значение,
  // пришедшее вместе с самими данными (профиль, список и т.д.)
  overrides: Map<string, boolean>;
  setOnline: (userId: string) => void;
  setOffline: (userId: string) => void;
}

export const usePresenceStore = create<PresenceState>((set) => ({
  overrides: new Map(),
  setOnline: (userId) =>
    set((s) => ({ overrides: new Map(s.overrides).set(userId, true) })),
  setOffline: (userId) =>
    set((s) => ({ overrides: new Map(s.overrides).set(userId, false) })),
}));

// Реактивный хук: если для userId уже прилетало живое событие — используем его,
// иначе — значение isOnline, которое пришло вместе с исходными данными
export function useIsOnline(userId: string | undefined, fallback: boolean | undefined): boolean {
  return usePresenceStore((s) => (userId && s.overrides.has(userId) ? s.overrides.get(userId)! : !!fallback));
}
