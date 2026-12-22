import { Injectable } from '@nestjs/common';

/**
 * Tracks revoked JWT IDs (jti) in memory until their natural expiration time
 * so that logged-out tokens cannot be reused.
 */
@Injectable()
export class TokenBlacklistService {
  private readonly revokedTokens = new Map<string, number>();

  revoke(jti: string, expiresAtMs: number): void {
    this.cleanup();
    this.revokedTokens.set(jti, expiresAtMs);
  }

  isRevoked(jti?: string): boolean {
    if (!jti) {
      return false;
    }
    const expiresAt = this.revokedTokens.get(jti);
    if (!expiresAt) {
      return false;
    }
    if (Date.now() > expiresAt) {
      this.revokedTokens.delete(jti);
      return false;
    }
    return true;
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [jti, expiresAt] of this.revokedTokens.entries()) {
      if (now > expiresAt) {
        this.revokedTokens.delete(jti);
      }
    }
  }
}
