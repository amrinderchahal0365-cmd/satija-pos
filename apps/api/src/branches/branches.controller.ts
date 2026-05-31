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
  createBranchSchema,
  listBranchesSchema,
  updateBranchSchema,
  type BranchResponse,
  type CreateBranchInput,
  type PaginatedResponse,
  type UpdateBranchInput,
} from '@satija/types';

import { Public } from '../common/decorators/public.decorator';
import { RequirePermissions } from '../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { BranchesService } from './branches.service';

@ApiTags('branches')
@Controller('branches')
export class BranchesController {
  constructor(private readonly branches: BranchesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List branches' })
  list(
    @Query(new ZodValidationPipe(listBranchesSchema))
    query: { page: number; pageSize: number; q?: string; isActive?: boolean },
  ): Promise<PaginatedResponse<BranchResponse>> {
    return this.branches.list(query);
  }

  @Public()
  @Get('by-slug/:slug')
  @ApiOperation({ summary: 'Get a branch by slug' })
  findBySlug(@Param('slug') slug: string): Promise<BranchResponse> {
    return this.branches.findBySlug(slug);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get a branch by id' })
  findOne(@Param('id') id: string): Promise<BranchResponse> {
    return this.branches.findById(id);
  }

  @ApiBearerAuth('access-token')
  @Post()
  @RequirePermissions('settings:write')
  @ApiOperation({ summary: 'Create a branch (admin only)' })
  create(
    @Body(new ZodValidationPipe(createBranchSchema)) input: CreateBranchInput,
  ): Promise<BranchResponse> {
    return this.branches.create(input);
  }

  @ApiBearerAuth('access-token')
  @Patch(':id')
  @RequirePermissions('settings:write')
  @ApiOperation({ summary: 'Update a branch' })
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateBranchSchema)) input: UpdateBranchInput,
  ): Promise<BranchResponse> {
    return this.branches.update(id, input);
  }

  @ApiBearerAuth('access-token')
  @Delete(':id')
  @RequirePermissions('settings:write')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deactivate a branch' })
  remove(@Param('id') id: string): Promise<void> {
    return this.branches.remove(id);
  }
}
