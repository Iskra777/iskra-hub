import { redirect } from "next/navigation";

// Корень приложения просто перенаправляет в ленту.
// AppShell сам разберётся, авторизован пользователь или нет (редирект на /login).
export default function RootPage() {
  redirect("/feed");
}
