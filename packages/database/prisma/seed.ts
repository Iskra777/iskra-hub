import { prisma } from "../src/index";

const ACHIEVEMENTS = [
  { slug: "first-post", title: "Перша іскра", description: "Опублікував перший пост", icon: "✨" },
  { slug: "ten-posts", title: "На хвилі", description: "Опублікував 10 постів", icon: "🌊" },
  { slug: "hundred-likes", title: "Батарея заряджена", description: "Отримав 100 лайків", icon: "🔋" },
  { slug: "ten-followers", title: "Перші прихильники", description: "10 підписників", icon: "👥" },
];

const TOPICS = [
  { slug: "tech", name: "Технології", icon: "💻", color: "#38BDF8" },
  { slug: "art", name: "Мистецтво", icon: "🎨", color: "#F472B6" },
  { slug: "streaming", name: "Стрімінг", icon: "🎥", color: "#A78BFA" },
  { slug: "gaming", name: "Ігри", icon: "🎮", color: "#34D399" },
  { slug: "music", name: "Музика", icon: "🎧", color: "#FBBF24" },
  { slug: "startups", name: "Стартапи", icon: "🚀", color: "#FB7185" },
];

async function main() {
  for (const a of ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where: { slug: a.slug },
      update: {},
      create: a,
    });
  }
  console.log("Достижения засеяны ✓");

  for (const t of TOPICS) {
    await prisma.topic.upsert({
      where: { slug: t.slug },
      update: {},
      create: t,
    });
  }
  console.log("Темы засеяны ✓");
}

main().finally(() => prisma.$disconnect());
