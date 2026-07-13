-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "birthDate" DATE,
ADD COLUMN     "city" VARCHAR(85),
ADD COLUMN     "gender" "Gender",
ADD COLUMN     "isBirthDateVisible" BOOLEAN NOT NULL DEFAULT false;
