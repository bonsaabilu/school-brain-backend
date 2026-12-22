import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { PrismaService } from '../../prisma/prisma.service';
import { TokenBlacklistService } from '../token-blacklist.service';
import { SAFE_USER_SELECT } from '../constants/user-select';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokenBlacklist: TokenBlacklistService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET!,
    });
  }

  async validate(payload: { sub: string; jti?: string }) {
    if (!payload?.sub || this.tokenBlacklist.isRevoked(payload.jti)) {
      return null;
    }

    const user = await this.prisma.user.findUnique({
      where: {
        id: payload.sub,
      },
      select: SAFE_USER_SELECT,
    });

    if (!user || !user.isActive) {
      return null;
    }

    return user;
  }
}
