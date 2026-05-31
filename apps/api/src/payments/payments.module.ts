import { Global, Module, forwardRef } from '@nestjs/common';
import { RazorpayGateway } from './razorpay.gateway';
import { StripeGateway } from './stripe.gateway';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { OrdersModule } from '../orders/orders.module';

export const PAYMENT_GATEWAYS = Symbol('PAYMENT_GATEWAYS');

/**
 * PaymentsModule owns the PaymentsController and the gateway providers.
 * It needs RefundsService (for `POST /payments/:id/refund`), which is
 * provided + exported by OrdersModule. The forwardRef breaks the
 * circular module reference (OrdersModule already imports PaymentsModule
 * for its OrdersService → PaymentsService dependency).
 */
@Global()
@Module({
  imports: [forwardRef(() => OrdersModule)],
  controllers: [PaymentsController],
  providers: [
    RazorpayGateway,
    StripeGateway,
    PaymentsService,
    {
      provide: PAYMENT_GATEWAYS,
      useFactory: (rzp: RazorpayGateway, stripe: StripeGateway) => {
        const map = new Map<string, RazorpayGateway | StripeGateway>();
        map.set('RAZORPAY', rzp);
        map.set('STRIPE', stripe);
        return map;
      },
      inject: [RazorpayGateway, StripeGateway],
    },
  ],
  exports: [PaymentsService, PAYMENT_GATEWAYS, RazorpayGateway, StripeGateway],
})
export class PaymentsModule {}
