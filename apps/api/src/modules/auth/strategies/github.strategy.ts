import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Strategy } from "passport-github2";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class GithubStrategy extends PassportStrategy(Strategy, "github") {
  constructor(config: ConfigService) {
    super({
      clientID: config.get<string>("GITHUB_CLIENT_ID") || "not-configured",
      clientSecret: config.get<string>("GITHUB_CLIENT_SECRET") || "not-configured",
      callbackURL: `${config.get<string>("NEXT_PUBLIC_API_URL")}/auth/github/callback`,
      scope: ["user:email"],
    });
  }

  async validate(accessToken: string, refreshToken: string, profile: any, done: any) {
    const email = profile.emails?.[0]?.value ?? `${profile.username}@github.local`;
    const user = {
      email,
      displayName: profile.displayName || profile.username,
      avatarUrl: profile.photos?.[0]?.value,
      provider: "GITHUB" as const,
    };
    done(null, user);
  }
}
