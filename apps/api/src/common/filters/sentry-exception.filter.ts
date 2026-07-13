import { ArgumentsHost, Catch, HttpException } from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";
import * as Sentry from "@sentry/node";

// Ловим всё, но в Sentry шлём только неожиданное — 4xx (валидация, авторизация,
// "не найдено") это нормальная часть работы API, а не повод для алерта
@Catch()
export class SentryExceptionFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const isExpectedHttpError = exception instanceof HttpException && exception.getStatus() < 500;
    if (!isExpectedHttpError) {
      Sentry.captureException(exception);
    }
    super.catch(exception, host);
  }
}
