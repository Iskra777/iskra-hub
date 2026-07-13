import { io, Socket } from "socket.io-client";

let socket: Socket | null = null;

// Синглтон — одно соединение на всю вкладку, переиспользуется между страницами
export function getSocket(accessToken: string): Socket {
  if (socket && socket.connected) return socket;

  socket = io(process.env.NEXT_PUBLIC_API_URL!, {
    auth: { token: accessToken },
    transports: ["websocket"],
  });

  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
