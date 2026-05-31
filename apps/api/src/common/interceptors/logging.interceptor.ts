import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { Observable, tap } from 'rxjs';

/**
 * Logs each request's method, path, status, and duration. Skips noisy
 * health endpoints. Pairs with AllExceptionsFilter — error logging is
 * the filter's job, success logging is this interceptor's.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const startedAt = process.hrtime.bigint();
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const { method, url } = req;

    return next.handle().pipe(
      tap(() => {
        if (url.startsWith('/health')) return;
        const elapsedMs = Number((process.hrtime.bigint() - startedAt) / 1_000_000n);
        this.logger.log(`${method} ${url} ${elapsedMs}ms`);
      }),
    );
  }
}
