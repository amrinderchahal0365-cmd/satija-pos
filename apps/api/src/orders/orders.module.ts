import { Module, forwardRef } from '@nestjs/common';
import { PaymentsModule } from '../payments/payments.module';
import { OrderEventsService } from './order-events.service';
import { OrderNumberService } from './order-number.service';
import { OrderPricingService } from './order-pricing.service';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { CouponsService } from './coupons.service';
import { CouponsController } from './coupons.controller';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { RefundsService } from './refunds.service';

/**
 * OrdersModule owns its own controllers and services.
 * PaymentsController lives in PaymentsModule (its natural home);
 * RefundsService is exported here so PaymentsModule can inject it
 * via the circular forwardRef.
 */
@Module({
  imports: [forwardRef(() => PaymentsModule)],
  controllers: [OrdersController, InvoicesController, CouponsController],
  providers: [
    OrdersService,
    OrderPricingService,
    OrderNumberService,
    OrderEventsService,
    CouponsService,
    InvoicesService,
    RefundsService,
  ],
  exports: [OrdersService, OrderEventsService, RefundsService, CouponsService],
})
export class OrdersModule {}
