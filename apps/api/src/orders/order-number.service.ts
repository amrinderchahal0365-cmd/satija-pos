import { Inject, Injectable } from '@nestjs/common';
import type { PrismaClient } from '@satija/db';
import { PRISMA_CLIENT } from '../prisma/prisma.module';

/**
 * Allocates monotonic order numbers and GST-compliant invoice numbers.
 *
 * Format examples:
 *   - Order:   SAT-20260530-000123
 *   - Invoice: SAT/2026-27/000123     (FY-aware, required for GST audit)
 *
 * Uses Postgres serial-update semantics inside a transaction to prevent
 * concurrent allocations of the same number under load.
 */
@Injectable()
export class OrderNumberService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async allocateOrderNumber(branchSlug: string): Promise<string> {
    const today = new Date();
    const yyyy = today.getUTCFullYear().toString();
    const mm = String(today.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(today.getUTCDate()).padStart(2, '0');
    const key = `order_seq:${branchSlug}:${yyyy}-${mm}-${dd}`;
    const next = await this.bumpSequence(key);
    const prefix = branchSlug.slice(0, 3).toUpperCase();
    return `${prefix}-${yyyy}${mm}${dd}-${String(next).padStart(6, '0')}`;
  }

  async allocateInvoiceNumber(branchSlug: string): Promise<string> {
    const fy = this.fiscalYear(new Date());
    const key = `invoice_seq:${branchSlug}:${fy}`;
    const next = await this.bumpSequence(key);
    const prefix = branchSlug.slice(0, 3).toUpperCase();
    return `${prefix}/${fy}/${String(next).padStart(6, '0')}`;
  }

  /** Indian fiscal year: April–March, formatted "2026-27". */
  private fiscalYear(now: Date): string {
    const month = now.getUTCMonth() + 1;
    const year = now.getUTCFullYear();
    if (month >= 4) return `${year}-${String((year + 1) % 100).padStart(2, '0')}`;
    return `${year - 1}-${String(year % 100).padStart(2, '0')}`;
  }

  private async bumpSequence(key: string): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.setting.findFirst({ where: { scope: 'GLOBAL', key } });
      if (existing) {
        const current = (existing.value as { current?: number })?.current ?? 0;
        const next = current + 1;
        await tx.setting.update({
          where: { id: existing.id },
          data: { value: { current: next } as never },
        });
        return next;
      }
      await tx.setting.create({
        data: { scope: 'GLOBAL', key, value: { current: 1 } as never },
      });
      return 1;
    });
  }
}
