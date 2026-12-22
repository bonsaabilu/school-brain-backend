import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

/**
 * In-memory sliding-window rate limiter for sensitive authentication endpoints
 * (login, register, change-password) to mitigate brute-force and credential stuffing.
 */
@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  private readonly store = new Map<string, RateLimitEntry>();
  private readonly maxRequests = Number(process.env.AUTH_RATE_LIMIT_MAX || 15);
  private readonly windowMs = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || 60_000);

  canActivate(context: ExecutionContext): boolean {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const request = context.switchToHttp().getRequest();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const forwarded = request.headers?.['x-forwarded-for'];
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
    const ip: string =
      (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : undefined) ||
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      request.ip ||
      'unknown';

    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const key = `${request.method}:${request.url}:${ip}`;
    const now = Date.now();
    const entry = this.store.get(key);

    if (!entry || now > entry.resetAt) {
      this.store.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }

    if (entry.count >= this.maxRequests) {
      throw new HttpException(
        'Too many authentication attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    entry.count += 1;
    return true;
  }
}
