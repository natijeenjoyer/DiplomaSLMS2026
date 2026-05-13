import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class SettingsService {
  constructor(private prisma: PrismaService) {}

  async getNumber(key: string, fallback: number): Promise<number> {
    const setting = await this.prisma.setting.findUnique({ where: { key } });
    if (setting === null) return fallback;
    const val = setting.value;
    const n = typeof val === 'number' ? val : Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  async getString(key: string, fallback: string): Promise<string> {
    const setting = await this.prisma.setting.findUnique({ where: { key } });
    if (setting === null) return fallback;
    const val = setting.value;
    return typeof val === 'string' ? val : fallback;
  }
}
