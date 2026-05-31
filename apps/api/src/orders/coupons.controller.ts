import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Public } from '../common/decorators/public.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CouponsService } from './coupons.service';

const validateQuerySchema = z.object({
  subtotalInPaise: z.coerce.number().int().min(0).default(0),
});

@ApiTags('coupons')
@Controller('coupons')
export class CouponsController {
  constructor(private readonly coupons: CouponsService) {}

  @Public()
  @Get(':code')
  @ApiOperation({ summary: 'Preview a coupon for a given cart subtotal' })
  preview(
    @Param('code') code: string,
    @Query(new ZodValidationPipe(validateQuerySchema)) query: { subtotalInPaise: number },
  ) {
    return this.coupons.validate(code.toUpperCase(), null, query.subtotalInPaise);
  }
}
