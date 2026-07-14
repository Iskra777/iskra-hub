import { create } from "zustand";

interface User {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: "USER" | "MODERATOR" | "ADMIN";
  emailVerifiedAt?: string | null;
}

interface AuthState {
  accessToken: string | null;
  user: User | null;
  isInitializing: boolean;
  setSession: (token: string, user: User) => void;
  clearSession: () => void;
  setInitializing: (v: boolean) => void;
}

// Токен и данные пользователя живут только в памяти вкладки — это осознанный
// компромисс: при перезагрузке страницы теряем состояние, но восстанавливаем
// его через /auth/refresh (см. AppShell), а не рискуем токеном в localStorage.
export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isInitializing: true,
  setSession: (accessToken, user) => set({ accessToken, user }),
  clearSession: () => set({ accessToken: null, user: null }),
  setInitializing: (isInitializing) => set({ isInitializing }),
}));
