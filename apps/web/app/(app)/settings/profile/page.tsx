"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, X, Globe, Twitter, Github, Instagram, Youtube, Linkedin, Facebook, Twitch } from "lucide-react";
import { GlassCard, Button, Avatar, SparkLoader } from "@iskra-hub/ui";
import { api } from "@/lib/api";
import { getAllCountries } from "@/lib/country";

const GENDER_OPTIONS = [
  { value: "", label: "Не вказано" },
  { value: "MALE", label: "Чоловік" },
  { value: "FEMALE", label: "Жінка" },
  { value: "OTHER", label: "Інше" },
];

const SOCIAL_FIELDS = [
  { key: "twitterUrl", icon: Twitter, label: "Twitter / X", placeholder: "https://twitter.com/username" },
  { key: "githubUrl", icon: Github, label: "GitHub", placeholder: "https://github.com/username" },
  { key: "instagramUrl", icon: Instagram, label: "Instagram", placeholder: "https://instagram.com/username" },
  { key: "youtubeUrl", icon: Youtube, label: "YouTube", placeholder: "https://youtube.com/@username" },
  { key: "linkedinUrl", icon: Linkedin, label: "LinkedIn", placeholder: "https://linkedin.com/in/username" },
  { key: "facebookUrl", icon: Facebook, label: "Facebook", placeholder: "https://facebook.com/username" },
  { key: "twitchUrl", icon: Twitch, label: "Twitch", placeholder: "https://twitch.tv/username" },
  { key: "websiteUrl", icon: Globe, label: "Вебсайт", placeholder: "https://example.com" },
] as const;

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-line bg-graphite px-4 text-base outline-none focus:border-spark/50 sm:text-sm";
const LABEL_CLASS = "mb-1.5 block text-sm font-medium text-ink-dim";

function TagInput({
  tags,
  onChange,
  placeholder,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");

  function addTag() {
    const value = draft.trim();
    if (!value || tags.includes(value) || tags.length >= 20) {
      setDraft("");
      return;
    }
    onChange([...tags, value]);
    setDraft("");
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <span
            key={tag}
            className="flex items-center gap-1.5 rounded-full bg-spark-dim px-3 py-1 text-xs font-medium text-spark-soft"
          >
            {tag}
            <button type="button" onClick={() => onChange(tags.filter((t) => t !== tag))}>
              <X size={12} />
            </button>
          </span>
        ))}
      </div>
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            addTag();
          }
        }}
        onBlur={addTag}
        maxLength={30}
        placeholder={placeholder}
        className={`${INPUT_CLASS} ${tags.length > 0 ? "mt-2" : ""}`}
      />
    </div>
  );
}

export default function EditProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countries] = useState(() => getAllCountries());

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [isBirthDateVisible, setIsBirthDateVisible] = useState(false);
  const [gender, setGender] = useState("");
  const [interests, setInterests] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});

  useEffect(() => {
    async function load() {
      const me = await api<any>("/users/me");
      setProfile(me);
      setDisplayName(me.displayName ?? "");
      setUsername(me.username ?? "");
      setBio(me.bio ?? "");
      setCountry(me.country ?? "");
      setCity(me.city ?? "");
      setBirthDate(me.birthDate ? String(me.birthDate).slice(0, 10) : "");
      setIsBirthDateVisible(!!me.isBirthDateVisible);
      setGender(me.gender ?? "");
      setInterests(me.interests ?? []);
      setSkills(me.skills ?? []);
      setSocialLinks(
        Object.fromEntries(SOCIAL_FIELDS.map((f) => [f.key, me[f.key] ?? ""])),
      );
      setLoading(false);
    }
    load();
  }, []);

  async function handleImageSelect(e: React.ChangeEvent<HTMLInputElement>, kind: "avatar" | "banner") {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
      const updated = await api<any>(`/users/me/${kind}`, {
        method: "POST",
        body: formData,
        isFormData: true,
      });
      setProfile(updated);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const socialLinksPayload = Object.fromEntries(
        SOCIAL_FIELDS.map((f) => [f.key, socialLinks[f.key]?.trim() || undefined]),
      );
      await api("/users/me", {
        method: "PATCH",
        body: JSON.stringify({
          displayName,
          username,
          bio,
          country: country || undefined,
          city: city || undefined,
          birthDate: birthDate || undefined,
          isBirthDateVisible,
          gender: gender || undefined,
          interests,
          skills,
          ...socialLinksPayload,
        }),
      });
      router.push(`/profile/${username}`);
    } catch (err: any) {
      setError(err.message);
      setSaving(false);
    }
  }

  if (loading || !profile) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <SparkLoader size={56} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-6 font-display text-2xl font-bold">Редагувати профіль</h1>

      <GlassCard className="mb-4 overflow-hidden p-0">
        <div
          className="relative h-36 bg-cover bg-center"
          style={{
            backgroundColor: "#121214",
            ...(profile.bannerUrl ? { backgroundImage: `url(${profile.bannerUrl})` } : {}),
          }}
        >
          <button
            type="button"
            onClick={() => bannerInputRef.current?.click()}
            className="absolute inset-0 flex items-center justify-center bg-void/0 text-transparent transition-colors hover:bg-void/50 hover:text-ink"
          >
            <Camera size={22} />
          </button>
          <input
            ref={bannerInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleImageSelect(e, "banner")}
          />
        </div>

        <div className="-mt-10 px-4 pb-4">
          <button type="button" onClick={() => avatarInputRef.current?.click()} className="group relative block">
            <Avatar
              src={profile.avatarUrl}
              alt={profile.displayName}
              size="xl"
              className="border-4 border-graphite"
            />
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-void/0 text-transparent transition-colors group-hover:bg-void/50 group-hover:text-ink">
              <Camera size={20} />
            </span>
          </button>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => handleImageSelect(e, "avatar")}
          />
        </div>
      </GlassCard>

      <GlassCard className="mb-4 flex flex-col gap-4 p-5">
        <h2 className="font-display text-lg font-bold">Основне</h2>

        <div>
          <label className={LABEL_CLASS}>Ім&apos;я</label>
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} className={INPUT_CLASS} />
        </div>

        <div>
          <label className={LABEL_CLASS}>Username</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            pattern="[a-zA-Z0-9_]+"
            minLength={3}
            maxLength={20}
            className={`${INPUT_CLASS} font-mono`}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Біографія</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={500}
            rows={3}
            className="w-full resize-none rounded-xl border border-line bg-graphite px-4 py-3 text-base outline-none focus:border-spark/50 sm:text-sm"
          />
        </div>
      </GlassCard>

      <GlassCard className="mb-4 flex flex-col gap-4 p-5">
        <h2 className="font-display text-lg font-bold">Особисте</h2>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>Країна</label>
            <select value={country} onChange={(e) => setCountry(e.target.value)} className={INPUT_CLASS}>
              <option value="">Не вказано</option>
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL_CLASS}>Місто</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} maxLength={85} className={INPUT_CLASS} />
          </div>
        </div>

        <div>
          <label className={LABEL_CLASS}>Стать</label>
          <select value={gender} onChange={(e) => setGender(e.target.value)} className={INPUT_CLASS}>
            {GENDER_OPTIONS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS}>Дата народження</label>
          <input
            type="date"
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            className={INPUT_CLASS}
          />
          <label className="mt-2 flex items-center gap-2 text-sm text-ink-dim">
            <input
              type="checkbox"
              checked={isBirthDateVisible}
              onChange={(e) => setIsBirthDateVisible(e.target.checked)}
              className="h-4 w-4 rounded border-line bg-graphite accent-spark"
            />
            Показувати дату народження на публічному профілі
          </label>
        </div>
      </GlassCard>

      <GlassCard className="mb-4 flex flex-col gap-4 p-5">
        <h2 className="font-display text-lg font-bold">Інтереси та навички</h2>

        <div>
          <label className={LABEL_CLASS}>Інтереси</label>
          <TagInput tags={interests} onChange={setInterests} placeholder="Напишіть і натисніть Enter..." />
        </div>

        <div>
          <label className={LABEL_CLASS}>Навички</label>
          <TagInput tags={skills} onChange={setSkills} placeholder="Напишіть і натисніть Enter..." />
        </div>
      </GlassCard>

      <GlassCard className="mb-4 flex flex-col gap-4 p-5">
        <h2 className="font-display text-lg font-bold">Соціальні посилання</h2>

        {SOCIAL_FIELDS.map(({ key, icon: Icon, label, placeholder }) => (
          <div key={key}>
            <label className={`${LABEL_CLASS} flex items-center gap-1.5`}>
              <Icon size={14} />
              {label}
            </label>
            <input
              value={socialLinks[key] ?? ""}
              onChange={(e) => setSocialLinks((prev) => ({ ...prev, [key]: e.target.value }))}
              placeholder={placeholder}
              maxLength={300}
              className={INPUT_CLASS}
            />
          </div>
        ))}
      </GlassCard>

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      <Button onClick={handleSave} disabled={saving} className="w-full">
        {saving ? "Збереження..." : "Зберегти зміни"}
      </Button>
    </div>
  );
}
