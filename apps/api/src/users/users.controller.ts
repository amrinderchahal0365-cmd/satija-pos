import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  listUsersSchema,
  updateUserSchema,
  type ListUsersQuery,
  type PaginatedResponse,
  type UpdateUserInput,
  type UserResponse,
} from '@satija/types';

import { RequirePermissions } from '../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { UsersService } from './users.service';

@ApiBearerAuth('access-token')
@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermissions('customers:read')
  @ApiOperation({ summary: 'List users with filters and pagination' })
  list(
    @Query(new ZodValidationPipe(listUsersSchema)) query: ListUsersQuery,
  ): Promise<PaginatedResponse<UserResponse>> {
    return this.users.list(query);
  }

  @Get(':id')
  @RequirePermissions('customers:read')
  @ApiOperation({ summary: 'Get a user by id' })
  findOne(@Param('id') id: string): Promise<UserResponse> {
    return this.users.findById(id);
  }

  @Patch(':id')
  @RequirePermissions('customers:write')
  @ApiOperation({ summary: 'Update a user (admin / manager only)' })
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) input: UpdateUserInput,
  ): Promise<UserResponse> {
    return this.users.update(id, input);
  }

  @Delete(':id')
  @RequirePermissions('customers:write')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete a user' })
  remove(@Param('id') id: string): Promise<void> {
    return this.users.softDelete(id);
  }
}
