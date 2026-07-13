import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";

@Injectable()
export class PollsService {
  async vote(userId: string, pollId: string, optionId: string) {
    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      include: { options: true },
    });
    if (!poll) throw new NotFoundException("Опрос не найден");
    if (poll.expiresAt && poll.expiresAt < new Date()) {
      throw new BadRequestException("Опрос завершён");
    }
    if (!poll.options.some((o) => o.id === optionId)) {
      throw new BadRequestException("Неверный вариант ответа");
    }

    // Убираем предыдущий голос пользователя в этом опросе (голос можно менять)
    await prisma.pollVote.deleteMany({
      where: { userId, option: { pollId } },
    });

    await prisma.pollVote.create({ data: { optionId, userId } });

    return this.getResults(pollId, userId);
  }

  async getResults(pollId: string, viewerId?: string) {
    const options = await prisma.pollOption.findMany({
      where: { pollId },
      include: {
        _count: { select: { votes: true } },
        votes: viewerId ? { where: { userId: viewerId } } : false,
      },
    });

    const totalVotes = options.reduce((sum, o) => sum + o._count.votes, 0);

    return {
      totalVotes,
      options: options.map((o) => ({
        id: o.id,
        text: o.text,
        votes: o._count.votes,
        percentage: totalVotes > 0 ? Math.round((o._count.votes / totalVotes) * 100) : 0,
        votedByViewer: viewerId ? o.votes.length > 0 : false,
      })),
    };
  }
}
