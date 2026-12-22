import { Controller, Post, Get, Param, UseGuards } from '@nestjs/common';
import { Role, type User } from '@prisma/client';
import { AiService } from './ai.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('ai')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('status')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.TEACHER)
  getAiServiceStatus() {
    return this.aiService.getStatus();
  }

  @Post('evaluate-all')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  evaluateAllStudents() {
    return this.aiService.evaluateAllStudents();
  }

  @Post('evaluate-student/:id')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.TEACHER)
  evaluateStudentRisk(
    @Param('id') id: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.aiService.evaluateStudentRisk(id, currentUser);
  }
}
