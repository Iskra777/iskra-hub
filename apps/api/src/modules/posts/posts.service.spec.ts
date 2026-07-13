import { Test } from "@nestjs/testing";
import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { PostsService } from "./posts.service";
import { CloudinaryService } from "../uploads/cloudinary.service";
import { PollsService } from "./polls.service";
import { AchievementsService } from "../achievements/achievements.service";

jest.mock("@iskra-hub/database", () => ({
  prisma: {
    post: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

const mockedPrisma = prisma as unknown as {
  post: Record<string, jest.Mock>;
  $transaction: jest.Mock;
};

describe("PostsService", () => {
  let service: PostsService;
  let pollsService: { getResults: jest.Mock };
  let achievements: { checkPostMilestones: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();

    pollsService = { getResults: jest.fn() };
    achievements = { checkPostMilestones: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        PostsService,
        { provide: CloudinaryService, useValue: { uploadBuffer: jest.fn() } },
        { provide: PollsService, useValue: pollsService },
        { provide: AchievementsService, useValue: achievements },
      ],
    }).compile();

    service = moduleRef.get(PostsService);
  });

  describe("create", () => {
    it("создаёт пост, извлекает хештеги и проверяет достижения (не черновик)", async () => {
      mockedPrisma.post.create.mockResolvedValue({
        id: "post-1",
        authorId: "user-1",
        content: "Привіт #iskra #hub",
        poll: null,
      });

      const result = await service.create("user-1", {
        content: "Привіт #iskra #hub",
      } as any);

      expect(mockedPrisma.post.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tags: ["iskra", "hub"] }),
        }),
      );
      expect(achievements.checkPostMilestones).toHaveBeenCalledWith("user-1");
      expect(result.id).toBe("post-1");
    });

    it("не проверяет достижения для черновика", async () => {
      mockedPrisma.post.create.mockResolvedValue({ id: "post-1", poll: null });

      await service.create("user-1", { content: "чернетка", isDraft: true } as any);

      expect(achievements.checkPostMilestones).not.toHaveBeenCalled();
    });

    it("бросает BadRequestException, если в опросе меньше 2 вариантов", async () => {
      await expect(
        service.create("user-1", {
          content: "опрос",
          poll: { question: "Q?", options: [{ text: "один" }] },
        } as any),
      ).rejects.toThrow(BadRequestException);

      expect(mockedPrisma.post.create).not.toHaveBeenCalled();
    });
  });

  describe("findOne", () => {
    it("бросает NotFoundException, если пост не существует", async () => {
      mockedPrisma.post.findUnique.mockResolvedValue(null);

      await expect(service.findOne("missing-id")).rejects.toThrow(NotFoundException);
    });

    it("бросает NotFoundException для чужого черновика", async () => {
      mockedPrisma.post.findUnique.mockResolvedValue({
        id: "post-1",
        authorId: "author-1",
        isDraft: true,
        poll: null,
      });

      await expect(service.findOne("post-1", "someone-else")).rejects.toThrow(NotFoundException);
    });

    it("возвращает черновик его автору", async () => {
      mockedPrisma.post.findUnique.mockResolvedValue({
        id: "post-1",
        authorId: "author-1",
        isDraft: true,
        poll: null,
      });

      const result = await service.findOne("post-1", "author-1");
      expect(result.id).toBe("post-1");
    });
  });

  describe("update / remove — проверка владельца", () => {
    it("бросает ForbiddenException при попытке удалить чужой пост", async () => {
      mockedPrisma.post.findUnique.mockResolvedValue({ id: "post-1", authorId: "author-1" });

      await expect(service.remove("someone-else", "post-1")).rejects.toThrow(ForbiddenException);
      expect(mockedPrisma.post.delete).not.toHaveBeenCalled();
    });

    it("бросает ForbiddenException при попытке отредактировать чужой пост", async () => {
      mockedPrisma.post.findUnique.mockResolvedValue({ id: "post-1", authorId: "author-1" });

      await expect(
        service.update("someone-else", "post-1", { content: "хак" } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(mockedPrisma.post.update).not.toHaveBeenCalled();
    });
  });

  describe("togglePin", () => {
    it("снимает закреп со старых постов и закрепляет новый в транзакции", async () => {
      mockedPrisma.post.findUnique.mockResolvedValue({
        id: "post-2",
        authorId: "user-1",
        isPinned: false,
      });

      const tx = {
        post: {
          updateMany: jest.fn().mockResolvedValue({}),
          update: jest.fn().mockResolvedValue({ id: "post-2", isPinned: true, poll: null }),
        },
      };
      mockedPrisma.$transaction.mockImplementation((cb: any) => cb(tx));

      const result = await service.togglePin("user-1", "post-2");

      expect(tx.post.updateMany).toHaveBeenCalledWith({
        where: { authorId: "user-1", isPinned: true },
        data: { isPinned: false },
      });
      expect(tx.post.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: "post-2" }, data: { isPinned: true } }),
      );
      expect(result.isPinned).toBe(true);
    });
  });
});
