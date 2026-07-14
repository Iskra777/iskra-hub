import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { prisma } from "@iskra-hub/database";
import { CloudinaryService } from "../uploads/cloudinary.service";
import { UpdateProfileDto } from "./dto/update-profile.dto";

const PUBLIC_USER_SELECT = {
  id: true,
  username: true,
  displayName: true,
  avatarUrl: true,
  bannerUrl: true,
  bio: true,
  country: true,
  city: true,
  birthDate: true,
  isBirthDateVisible: true,
  gender: true,
  interests: true,
  skills: true,
  websiteUrl: true,
  twitterUrl: true,
  githubUrl: true,
  instagramUrl: true,
  youtubeUrl: true,
  linkedinUrl: true,
  facebookUrl: true,
  twitchUrl: true,
  role: true,
  isOnline: true,
  lastSeenAt: true,
  level: true,
  xp: true,
  createdAt: true,
  _count: {
    select: { posts: true, followers: true, following: true },
  },
} as const;

@Injectable()
export class UsersService {
  constructor(private cloudinary: CloudinaryService) {}

  async getById(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      // emailVerifiedAt — тільки для власного профілю (/users/me), не для публічного PUBLIC_USER_SELECT
      select: { ...PUBLIC_USER_SELECT, emailVerifiedAt: true },
    });
    if (!user) throw new NotFoundException("Пользователь не найден");
    return user;
  }

  async getByUsername(username: string, viewerId?: string) {
    const user = await prisma.user.findUnique({
      where: { username },
      select: PUBLIC_USER_SELECT,
    });
    if (!user) throw new NotFoundException("Пользователь не найден");

    const isOwnProfile = viewerId === user.id;

    let isFollowedByViewer = false;
    let isFriend = false;
    if (viewerId && !isOwnProfile) {
      const [viewerFollowsUser, userFollowsViewer] = await Promise.all([
        prisma.follow.findUnique({
          where: { followerId_followingId: { followerId: viewerId, followingId: user.id } },
        }),
        prisma.follow.findUnique({
          where: { followerId_followingId: { followerId: user.id, followingId: viewerId } },
        }),
      ]);
      isFollowedByViewer = !!viewerFollowsUser;
      // "Друг" = взаємна підписка, окремої моделі немає
      isFriend = !!viewerFollowsUser && !!userFollowsViewer;
    }

    // Дату рождения показываем чужим зрителям, только если владелец явно это разрешил
    const birthDate = isOwnProfile || user.isBirthDateVisible ? user.birthDate : null;

    return { ...user, birthDate, isFollowedByViewer, isFriend };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    if (dto.username) {
      const existing = await prisma.user.findUnique({ where: { username: dto.username } });
      if (existing && existing.id !== userId) {
        throw new ConflictException("Username вже зайнятий");
      }
    }

    return prisma.user.update({
      where: { id: userId },
      data: {
        ...dto,
        birthDate: dto.birthDate !== undefined ? new Date(dto.birthDate) : undefined,
      },
      select: PUBLIC_USER_SELECT,
    });
  }

  async updateAvatar(userId: string, file: Express.Multer.File) {
    this.validateImage(file);
    const result = await this.cloudinary.uploadBuffer(file.buffer, {
      folder: `iskra-hub/avatars`,
      publicId: userId,
    });
    return prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: result.secure_url },
      select: PUBLIC_USER_SELECT,
    });
  }

  async updateBanner(userId: string, file: Express.Multer.File) {
    this.validateImage(file);
    const result = await this.cloudinary.uploadBuffer(file.buffer, {
      folder: `iskra-hub/banners`,
      publicId: userId,
    });
    return prisma.user.update({
      where: { id: userId },
      data: { bannerUrl: result.secure_url },
      select: PUBLIC_USER_SELECT,
    });
  }

  async search(query: string, limit = 10) {
    if (!query.trim()) return [];
    return prisma.user.findMany({
      where: {
        OR: [
          { username: { contains: query, mode: "insensitive" } },
          { displayName: { contains: query, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        avatarUrl: true,
        isOnline: true,
      },
      take: limit,
    });
  }

  private validateImage(file: Express.Multer.File) {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.mimetype)) {
      throw new BadRequestException("Разрешены только JPG, PNG и WEBP");
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException("Максимальный размер файла — 5 МБ");
    }
  }
}
