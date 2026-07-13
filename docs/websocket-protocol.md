# WebSocket-протокол

Реализация: `apps/api/src/modules/realtime/realtime.gateway.ts` (Socket.io, с Redis-адаптером для горизонтального масштабирования — см. `redis.adapter.ts`).

## Подключение и аутентификация

Клиент передаёт access-токен в handshake, не в заголовках:

```ts
io(API_URL, { auth: { token: accessToken }, transports: ["websocket"] });
```

На сервере токен проверяется в `handleConnection` (`JwtService.verify` с секретом `JWT_ACCESS_SECRET`). Невалидный или отсутствующий токен — соединение сразу разрывается (`client.disconnect()`).

При успешном подключении сокет автоматически вступает в персональную комнату `user:{userId}` — туда шлются уведомления конкретному пользователю независимо от количества открытых вкладок/устройств.

## Комнаты (rooms)

| Комната | Кто в ней | Зачем |
|---|---|---|
| `user:{userId}` | Все сокеты пользователя | Личные уведомления (`notification:new`) |
| `conversation:{conversationId}` | Участники, вызвавшие `conversation:join` | Сообщения и typing-индикаторы конкретного диалога |

## События: клиент → сервер

| Событие | Payload | Действие |
|---|---|---|
| `conversation:join` | `{ conversationId }` | Подписка на комнату диалога |
| `conversation:leave` | `{ conversationId }` | Отписка от комнаты диалога |
| `conversation:markRead` | `{ conversationId }` | Отмечает диалог прочитанным (обновляет `lastReadAt`), рассылает `conversation:read` остальным участникам комнаты |
| `typing:start` | `{ conversationId }` | Транслирует остальным участникам комнаты, что пользователь печатает |
| `typing:stop` | `{ conversationId }` | Аналогично, индикатор выключен |

## События: сервер → клиент

| Событие | Кому | Payload | Когда |
|---|---|---|---|
| `message:new` | Комнате `conversation:{id}` | объект `Message` (с `sender`) | После сохранения нового сообщения (вызывается из `MessagesService.sendMessage`) |
| `notification:new` | Комнате `user:{recipientId}` | объект `Notification` (с `actor`) | При создании уведомления (`NotificationsService.notify`) — лайк, коммент, фоллоу, ачивка и т.д. |
| `user:online` / `user:offline` | Всем подключённым клиентам (broadcast) | `{ userId }` | Когда у пользователя появляется/пропадает последнее активное соединение (`PresenceService`, состояние — в Redis) |
| `conversation:read` | Остальным в комнате `conversation:{id}` (не отправителю) | `{ userId, conversationId }` | В ответ на `conversation:markRead` |
| `typing:start` / `typing:stop` | Остальным в комнате `conversation:{id}` (не отправителю) | `{ userId, conversationId }` | Ретрансляция одноимённых клиентских событий |

## Известное расхождение с фронтендом

Бэкенд уже эмитит `notification:new`, `user:online`/`user:offline` и `typing:start`/`typing:stop`, но текущий веб-клиент (`apps/web`) их не слушает — подписан только на `message:new` (см. `app/(app)/messages/[conversationId]/page.tsx`). Индикатор "печатает...", живой статус онлайн и real-time push уведомлений на фронтенде пока не реализованы, хотя серверная часть протокола для них готова.
