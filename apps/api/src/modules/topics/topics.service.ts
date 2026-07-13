import { Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";

@Injectable()
export class TopicsService {
  async findAll() {
    return prisma.topic.findMany({ orderBy: { name: "asc" } });
  }

  async findBySlug(slug: string) {
    const topic = await prisma.topic.findUnique({ where: { slug } });
    if (!topic) throw new NotFoundException("Тема не знайдена");
    return topic;
  }
}
