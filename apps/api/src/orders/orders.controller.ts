import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { JwtPayload } from '@satija/auth';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { OrdersService } from './orders.service';
import {
  cancelOrderSchema,
  listOrdersSchema,
  placeOrderSchema,
  type CancelOrderInput,
  type ListOrdersQuery,
  type OrderResponse,
  type PlaceOrderInput,
  type PlaceOrderResult,
} from './orders.types';

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /**
   * Public so guest checkouts work. Authenticated callers get a customer-
   * linked order; anonymous callers must supply guestName + guestPhone.
   */
  @Public()
  @Post()
  @ApiHeader({
    name: 'Idempotency-Key',
    description: 'Stable client-supplied UUID. Replay-safe — same key returns the same order.',
    required: false,
  })
  @ApiOperation({ summary: 'Place an order. Returns the order plus a payment intent.' })
  async place(
    @Body(new ZodValidationPipe(placeOrderSchema)) input: PlaceOrderInput,
    @CurrentUser() user: JwtPayload | null,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<PlaceOrderResult> {
    return this.orders.place(input, user ?? null, idempotencyKey);
  }

  @ApiBearerAuth('access-token')
  @Get()
  @ApiOperation({ summary: 'List orders. Customers see their own; staff see their branch.' })
  list(
    @Query(new ZodValidationPipe(listOrdersSchema)) query: ListOrdersQuery,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.orders.list(query, user);
  }

  @ApiBearerAuth('access-token')
  @Get('by-number/:orderNumber')
  findByNumber(
    @Param('orderNumber') orderNumber: string,
    @CurrentUser() user: JwtPayload,
  ): Promise<OrderResponse> {
    return this.orders.findByNumber(orderNumber, user);
  }

  @ApiBearerAuth('access-token')
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload): Promise<OrderResponse> {
    return this.orders.findById(id, user);
  }

  @ApiBearerAuth('access-token')
  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel an order. Customers may cancel within 5 minutes; staff anytime.' })
  cancel(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(cancelOrderSchema)) input: CancelOrderInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<OrderResponse> {
    return this.orders.cancel(id, input, user);
  }
}
