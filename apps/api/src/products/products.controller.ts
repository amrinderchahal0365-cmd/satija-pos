import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createProductSchema,
  listProductsSchema,
  updateProductSchema,
  type CreateProductInput,
  type ListProductsQuery,
  type PaginatedResponse,
  type ProductResponse,
  type UpdateProductInput,
} from '@satija/types';

import { Public } from '../common/decorators/public.decorator';
import { RequirePermissions } from '../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ProductsService } from './products.service';

@ApiTags('catalog')
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List products with filters, sort, and pagination' })
  list(
    @Query(new ZodValidationPipe(listProductsSchema)) query: ListProductsQuery,
  ): Promise<PaginatedResponse<ProductResponse>> {
    return this.products.list(query);
  }

  @Public()
  @Get('by-slug/:slug')
  @ApiOperation({ summary: 'Get a product by slug' })
  findBySlug(@Param('slug') slug: string): Promise<ProductResponse> {
    return this.products.findBySlug(slug);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get a product by id' })
  findOne(@Param('id') id: string): Promise<ProductResponse> {
    return this.products.findById(id);
  }

  @ApiBearerAuth('access-token')
  @Post()
  @RequirePermissions('catalog:write')
  @ApiOperation({ summary: 'Create a product' })
  create(
    @Body(new ZodValidationPipe(createProductSchema)) input: CreateProductInput,
  ): Promise<ProductResponse> {
    return this.products.create(input);
  }

  @ApiBearerAuth('access-token')
  @Patch(':id')
  @RequirePermissions('catalog:write')
  @ApiOperation({ summary: 'Update a product' })
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateProductSchema)) input: UpdateProductInput,
  ): Promise<ProductResponse> {
    return this.products.update(id, input);
  }

  @ApiBearerAuth('access-token')
  @Delete(':id')
  @RequirePermissions('catalog:delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a product' })
  remove(@Param('id') id: string): Promise<void> {
    return this.products.softDelete(id);
  }
}
