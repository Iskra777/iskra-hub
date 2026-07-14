import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import * as Sentry from "@sentry/node";
import { AppModule } from "./app.module";
import { RedisIoAdapter } from "./modules/realtime/redis.adapter";
import { SentryExceptionFilter } from "./common/filters/sentry-exception.filter";

// Без SENTRY_DSN — просто no-op, отчёты об ошибках не отправляются никуда
if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV ?? "development",
    tracesSampleRate: 0.1,
  });
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new SentryExceptionFilter(app.getHttpAdapter()));

  // Базовые security-заголовки (X-Content-Type-Options, X-Frame-Options и т.д.).
  // CSP отключаем — это чистый JSON API, HTML/JS отсюда не отдаётся, а дефолтный
  // CSP-хелмета иначе может мешать документации/дебагу через браузер напрямую
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cookieParser());
  app.enableCors({
    // CLIENT_URL может содержать несколько адресов через запятую —
    // удобно для одновременной разработки с ПК и телефона в одной Wi-Fi сети
    origin: process.env.CLIENT_URL?.split(",").map((url) => url.trim()),
    credentials: true, // нужно для httpOnly refresh cookie
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // выкидывает поля, не описанные в DTO
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Redis adapter — позволяет масштабировать WebSocket-сервер горизонтально:
  // события синхронизируются между инстансами через Redis pub/sub
  const redisIoAdapter = new RedisIoAdapter(app, process.env.REDIS_URL!);
  await redisIoAdapter.connectToRedis();
  app.useWebSocketAdapter(redisIoAdapter);

  //app.setGlobalPrefix("api");
  await app.listen(process.env.PORT ?? 4000);
  console.log(`🚀 Iskra Hub API запущен на порту ${process.env.PORT ?? 4000}`);
}
bootstrap();
