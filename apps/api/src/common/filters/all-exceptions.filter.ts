import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Prisma } from '@satija/db';

interface NormalizedError {
  statusCode: number;
  message: string;
  code?: string;
  errors?: Record<string, string[]>;
}

/**
 * Single exception filter that normalises every error into the API's
 * `ApiError` envelope. Logs server-side errors with full stack; never
 * leaks internals to clients in production.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    const normalized = this.normalize(exception);

    if (normalized.statusCode >= 500) {
      this.logger.error(
        `[${request.method} ${request.url}] ${normalized.message}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    void reply.status(normalized.statusCode).send({
      statusCode: normalized.statusCode,
      message: normalized.message,
      ...(normalized.code ? { code: normalized.code } : {}),
      ...(normalized.errors ? { errors: normalized.errors } : {}),
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }

  private normalize(exception: unknown): NormalizedError {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        return { statusCode: status, message: body };
      }
      const obj = body as Record<string, unknown>;
      return {
        statusCode: status,
        message: (obj.message as string | undefined) ?? exception.message,
        code: obj.code as string | undefined,
        errors: obj.errors as Record<string, string[]> | undefined,
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      return this.fromPrismaKnown(exception);
    }
    if (exception instanceof Prisma.PrismaClientValidationError) {
      return { statusCode: HttpStatus.BAD_REQUEST, message: 'Invalid database query' };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    };
  }

  private fromPrismaKnown(err: Prisma.PrismaClientKnownRequestError): NormalizedError {
    switch (err.code) {
      case 'P2002': {
        const target = (err.meta?.target as string[] | undefined)?.join(', ') ?? 'field';
        return {
          statusCode: HttpStatus.CONFLICT,
          message: `Unique constraint violated on ${target}`,
          code: err.code,
        };
      }
      case 'P2003':
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Foreign key constraint violated',
          code: err.code,
        };
      case 'P2025':
        return {
          statusCode: HttpStatus.NOT_FOUND,
          message: 'Record not found',
          code: err.code,
        };
      default:
        return {
          statusCode: HttpStatus.BAD_REQUEST,
          message: 'Database error',
          code: err.code,
        };
    }
  }
}
