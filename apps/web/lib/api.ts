import { useAuthStore } from "./auth-store";
const API_URL = process.env.NEXT_PUBLIC_API_URL;
let refreshPromise: Promise<string | null> | null = null;
async function refreshAccessToken(): Promise<string | null> {
  // Дедупликация: если несколько запросов словили 401 одновременно,
  // рефреш должен произойти только один раз, а не по разу на каждый запрос
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json();
        return data.accessToken as string;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

interface ApiOptions extends RequestInit {
  isFormData?: boolean;
}

export async function api<T = unknown>(path: string, options: ApiOptions = {}): Promise<T> {
  const { accessToken } = useAuthStore.getState();

  const doFetch = (token: string | null) =>
    fetch(`${API_URL}${path}`, { ...options, credentials: "include", headers: {
        ...(options.isFormData ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

  let res = await doFetch(accessToken);

  // Access token истёк — пробуем обновить один раз и повторить запрос
  if (res.status === 401 && accessToken) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      useAuthStore.setState({ accessToken: newToken });
      res = await doFetch(newToken);
    } else {
      useAuthStore.getState().clearSession();
      if (typeof window !== "undefined") window.location.href = "/login";
      throw new Error("Сессия истекла");
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Ошибка запроса: ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}
