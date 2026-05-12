-- AlterTable: add unique constraint on categories.nameEn
ALTER TABLE "categories" ADD CONSTRAINT "categories_nameEn_key" UNIQUE ("nameEn");
