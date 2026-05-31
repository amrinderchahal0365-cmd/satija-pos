import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import type { ZodTypeAny, z } from 'zod';

/**
 * NestJS pipe that validates input against a Zod schema and transforms it
 * (coercion + defaults) into the inferred type. Throws BadRequestException
 * with a structured field-error map on validation failure.
 *
 * Usage:
 *   @Body(new ZodValidationPipe(loginSchema)) input: LoginInput
 *   @Query(new ZodValidationPipe(listProductsSchema)) query: ListProductsQuery
 */
@Injectable()
export class ZodValidationPipe<TSchema extends ZodTypeAny> implements PipeTransform {
  constructor(private readonly schema: TSchema) {}

  transform(value: unknown): z.infer<TSchema> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Validation failed',
        errors: result.error.flatten().fieldErrors,
      });
    }
    return result.data;
  }
}
