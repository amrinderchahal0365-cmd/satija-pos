import { Body, Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { JwtPayload } from '@satija/auth';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermissions } from '../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PaymentsService } from './payments.service';
import { RefundsService } from '../orders/refunds.service';

const captureRazorpaySchema = z.object({
  razorpayOrderId: z.string().min(2).max(64),
  razorpayPaymentId: z.string().min(2).max(64),
  razorpaySignature: z.string().min(2).max(256),
});

const issueRefundSchema = z.object({
  amountInPaise: z.coerce.number().int().min(1).max(100_000_000),
  reason: z.string().min(2).max(280),
});

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly refunds: RefundsService,
  ) {}

  /**
   * Razorpay Checkout returns three values to the browser; the browser
   * relays them here so we can verify the signature server-side and flip
   * the order to CONFIRMED. Public so guest checkouts complete without
   * re-authenticating.
   */
  @Public()
  @Post('razorpay/capture')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify Razorpay signature and capture the payment' })
  capture(@Body(new ZodValidationPipe(captureRazorpaySchema)) input: z.infer<typeof captureRazorpaySchema>) {
    return this.payments.captureRazorpay(input);
  }

  @ApiBearerAuth('access-token')
  @Post(':paymentId/refund')
  @RequirePermissions('orders:refund')
  @ApiOperation({ summary: 'Issue a partial or full refund' })
  refund(
    @Param('paymentId') paymentId: string,
    @Body(new ZodValidationPipe(issueRefundSchema)) input: z.infer<typeof issueRefundSchema>,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.refunds.issue({ paymentId, ...input }, user);
  }
}
