import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { JwtPayload } from '@satija/auth';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { OrdersService } from './orders.service';
import { InvoicesService } from './invoices.service';

@ApiTags('orders')
@ApiBearerAuth('access-token')
@Controller('orders/:id/invoice')
export class InvoicesController {
  constructor(
    private readonly invoices: InvoicesService,
    private readonly orders: OrdersService,
  ) {}

  /**
   * Returns the structured invoice document. Frontends render to PDF
   * client-side: web prints with CSS @media print, the POS app drives an
   * ESC/POS printer adapter (Phase 5).
   */
  @Get()
  @ApiOperation({ summary: 'GST-compliant invoice for the order' })
  async get(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    await this.orders.findById(id, user);
    return this.invoices.build(id);
  }
}
