import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Resend } from "resend";

const BASE_TEMPLATE = (title: string, body: string) => `
  <div style="background:#09090B;padding:40px 24px;font-family:sans-serif;color:#F4F4F6;">
    <div style="max-width:420px;margin:0 auto;background:#121214;border-radius:16px;padding:32px;border:1px solid rgba(255,255,255,0.07);">
      <p style="font-size:20px;font-weight:700;margin:0 0 24px;">Iskra <span style="color:#FFA500;">⚡</span></p>
      <h1 style="font-size:18px;margin:0 0 12px;">${title}</h1>
      ${body}
    </div>
  </div>
`;

@Injectable()
export class MailService {
  // null, якщо RESEND_API_KEY не задано — конструктор Resend кидає виняток на
  // порожньому ключі, тож не можна створювати клієнт безумовно (це б валило весь API на старті)
  private resend: Resend | null;
  private from: string;
  private logger = new Logger(MailService.name);

  constructor(private config: ConfigService) {
    const apiKey = this.config.get<string>("RESEND_API_KEY");
    this.resend = apiKey ? new Resend(apiKey) : null;
    this.from = this.config.get<string>("MAIL_FROM") ?? "Iskra Hub <onboarding@resend.dev>";

    if (!this.resend) {
      this.logger.warn(
        "RESEND_API_KEY не задано — листи не надсилатимуться, посилання лише логуватимуться (див. .env.example)",
      );
    }
  }

  // Провал відправки (як і відсутність ключа) не повинен ронити запит користувача — лише логуємо
  private async sendSafely(to: string, subject: string, html: string, devFallbackLog: string) {
    if (!this.resend) {
      this.logger.log(`[DEV] ${devFallbackLog}`);
      return;
    }
    try {
      // SDK Resend НЕ кидає виняток на помилках рівня API (напр. sandbox-обмеження
      // отримувача) — повертає { data: null, error: {...} } і не логує це саме
      const { data, error } = await this.resend.emails.send({ from: this.from, to, subject, html });
      if (error) {
        this.logger.error(`Resend відхилив лист "${subject}" на ${to}: [${error.name}] ${error.message}`);
      } else {
        this.logger.log(`Лист "${subject}" надіслано на ${to} (id: ${data?.id})`);
      }
    } catch (err: any) {
      this.logger.error(`Не вдалося надіслати лист "${subject}" на ${to}: ${err.message}`);
    }
  }

  async sendPasswordResetEmail(to: string, resetUrl: string) {
    const html = BASE_TEMPLATE(
      "Відновлення пароля",
      `
        <p style="font-size:14px;color:#8D8D96;line-height:1.5;margin:0 0 24px;">
          Ви (або хтось інший) запросили скидання пароля для вашого акаунта. Якщо це були не ви — просто проігноруйте цей лист.
        </p>
        <a href="${resetUrl}" style="display:inline-block;background:linear-gradient(135deg,#FFA500,#FFC864);color:#09090B;font-weight:600;text-decoration:none;padding:12px 24px;border-radius:12px;font-size:14px;">
          Встановити новий пароль
        </a>
        <p style="font-size:12px;color:#8D8D96;margin:24px 0 0;">Посилання дійсне протягом 1 години.</p>
      `,
    );
    await this.sendSafely(
      to,
      "Відновлення пароля — Iskra Hub",
      html,
      `Посилання для відновлення пароля (${to}): ${resetUrl}`,
    );
  }

  async sendVerificationEmail(to: string, verifyUrl: string) {
    const html = BASE_TEMPLATE(
      "Підтвердіть email",
      `
        <p style="font-size:14px;color:#8D8D96;line-height:1.5;margin:0 0 24px;">
          Ще один крок — підтвердіть, що це ваша поштова адреса, і акаунт в Iskra Hub повністю активується.
        </p>
        <a href="${verifyUrl}" style="display:inline-block;background:linear-gradient(135deg,#FFA500,#FFC864);color:#09090B;font-weight:600;text-decoration:none;padding:12px 24px;border-radius:12px;font-size:14px;">
          Підтвердити email
        </a>
        <p style="font-size:12px;color:#8D8D96;margin:24px 0 0;">Посилання дійсне протягом 24 годин.</p>
      `,
    );
    await this.sendSafely(
      to,
      "Підтвердіть email — Iskra Hub",
      html,
      `Посилання для підтвердження email (${to}): ${verifyUrl}`,
    );
  }

  async sendOAuthAccountNotice(to: string, provider: "GOOGLE" | "GITHUB") {
    const providerLabel = provider === "GOOGLE" ? "Google" : "GitHub";
    const html = BASE_TEMPLATE(
      "Запит на відновлення пароля",
      `
        <p style="font-size:14px;color:#8D8D96;line-height:1.5;margin:0;">
          Хтось запросив відновлення пароля для цього email, але ваш акаунт в Iskra Hub привʼязаний до входу через ${providerLabel}.
          У нього немає окремого пароля — просто увійдіть через ${providerLabel} як зазвичай.
        </p>
      `,
    );
    await this.sendSafely(
      to,
      "Відновлення пароля — Iskra Hub",
      html,
      `Запит скидання пароля для OAuth-акаунта (${to}, провайдер ${providerLabel}) — лист не потрібен`,
    );
  }
}
