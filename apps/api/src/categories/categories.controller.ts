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
  createCategorySchema,
  listCategoriesSchema,
  updateCategorySchema,
  type CategoryResponse,
  type CreateCategoryInput,
  type PaginatedResponse,
  type UpdateCategoryInput,
} from '@satija/types';

import { Public } from '../common/decorators/public.decorator';
import { RequirePermissions } from '../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CategoriesService } from './categories.service';

@ApiTags('catalog')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List categories' })
  list(
    @Query(new ZodValidationPipe(listCategoriesSchema))
    query: { page: number; pageSize: number; q?: string; isActive?: boolean },
  ): Promise<PaginatedResponse<CategoryResponse>> {
    return this.categories.list(query);
  }

  @Public()
  @Get('by-slug/:slug')
  @ApiOperation({ summary: 'Get a category by slug' })
  findBySlug(@Param('slug') slug: string): Promise<CategoryResponse> {
    return this.categories.findBySlug(slug);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get a category by id' })
  findOne(@Param('id') id: string): Promise<CategoryResponse> {
    return this.categories.findById(id);
  }

  @ApiBearerAuth('access-token')
  @Post()
  @RequirePermissions('catalog:write')
  @ApiOperation({ summary: 'Create a category' })
  create(
    @Body(new ZodValidationPipe(createCategorySchema)) input: CreateCategoryInput,
  ): Promise<CategoryResponse> {
    return this.categories.create(input);
  }

  @ApiBearerAuth('access-token')
  @Patch(':id')
  @RequirePermissions('catalog:write')
  @ApiOperation({ summary: 'Update a category' })
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateCategorySchema)) input: UpdateCategoryInput,
  ): Promise<CategoryResponse> {
    return this.categories.update(id, input);
  }

  @ApiBearerAuth('access-token')
  @Delete(':id')
  @RequirePermissions('catalog:delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deactivate a category' })
  remove(@Param('id') id: string): Promise<void> {
    return this.categories.remove(id);
  }
}
