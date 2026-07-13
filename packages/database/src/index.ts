import { PrismaClient } from "@prisma/client";

// Singleton — важно в dev-режиме Next.js/NestJS с hot-reload,
// иначе каждый reload будет плодить новые подключения к БД.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export * from "@prisma/client";
