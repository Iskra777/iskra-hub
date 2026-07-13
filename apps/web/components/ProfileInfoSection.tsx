import { Globe, Twitter, Github, Instagram, Youtube, Linkedin, Facebook, Twitch } from "lucide-react";
import { GlassCard } from "@iskra-hub/ui";

const SOCIAL_LINKS = [
  { key: "twitterUrl", icon: Twitter, label: "Twitter / X" },
  { key: "githubUrl", icon: Github, label: "GitHub" },
  { key: "instagramUrl", icon: Instagram, label: "Instagram" },
  { key: "youtubeUrl", icon: Youtube, label: "YouTube" },
  { key: "linkedinUrl", icon: Linkedin, label: "LinkedIn" },
  { key: "facebookUrl", icon: Facebook, label: "Facebook" },
  { key: "twitchUrl", icon: Twitch, label: "Twitch" },
  { key: "websiteUrl", icon: Globe, label: "Вебсайт" },
] as const;

interface ProfileInfoSectionProps {
  profile: {
    bio?: string | null;
    interests?: string[];
    skills?: string[];
  } & Record<string, string | null | undefined>;
}

export function ProfileInfoSection({ profile }: ProfileInfoSectionProps) {
  const activeSocialLinks = SOCIAL_LINKS.filter((s) => profile[s.key]);
  const hasInterests = (profile.interests?.length ?? 0) > 0;
  const hasSkills = (profile.skills?.length ?? 0) > 0;

  if (!profile.bio && !hasInterests && !hasSkills && activeSocialLinks.length === 0) {
    return null;
  }

  return (
    <GlassCard className="p-5">
      <h2 className="mb-4 font-display text-lg font-bold">Інформація</h2>

      <div className="flex flex-col gap-5">
        {profile.bio && (
          <section>
            <h3 className="mb-1.5 text-sm font-semibold text-ink-dim">Про себе</h3>
            <p className="text-sm leading-relaxed">{profile.bio}</p>
          </section>
        )}

        {hasInterests && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-ink-dim">Інтереси</h3>
            <div className="flex flex-wrap gap-2">
              {profile.interests!.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-spark-dim px-3 py-1 text-xs font-medium text-spark-soft"
                >
                  {tag}
                </span>
              ))}
            </div>
          </section>
        )}

        {hasSkills && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-ink-dim">Навички</h3>
            <div className="flex flex-wrap gap-2">
              {profile.skills!.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-line bg-white/5 px-3 py-1 text-xs font-medium text-ink"
                >
                  {tag}
                </span>
              ))}
            </div>
          </section>
        )}

        {activeSocialLinks.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-ink-dim">Соціальні посилання</h3>
            <div className="flex flex-wrap gap-2">
              {activeSocialLinks.map(({ key, icon: Icon, label }) => (
                <a
                  key={key}
                  href={profile[key]!}
                  target="_blank"
                  rel="noreferrer"
                  title={label}
                  aria-label={label}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-ink-dim transition-colors hover:border-spark/40 hover:text-spark"
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </GlassCard>
  );
}
