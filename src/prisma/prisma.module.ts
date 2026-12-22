// src/prisma/prisma.module.ts
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { AccessControlService } from '../auth/access-control.service';

@Global() // Making it global avoids having to import PrismaModule in every feature module
@Module({
  providers: [PrismaService, AccessControlService],
  exports: [PrismaService, AccessControlService],
})
export class PrismaModule {}
