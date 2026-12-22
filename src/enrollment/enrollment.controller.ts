import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import { EnrollmentService } from './enrollment.service';

import { CreateEnrollmentDto } from './dto/create-enrollment.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

import { Permission, Role, type User } from '@prisma/client';

@Controller('enrollments')
@UseGuards(JwtAuthGuard, PermissionGuard, RolesGuard)
export class EnrollmentController {
  constructor(
    private readonly enrollmentService: EnrollmentService,
  ) { }

  @Post()
  @RequirePermissions(
    Permission.STUDENT_UPDATE,
  )
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  create(
    @Body() dto: CreateEnrollmentDto,
  ) {
    return this.enrollmentService.create(dto);
  }

  @Get()
  @RequirePermissions(
    Permission.STUDENT_READ,
  )
  findAll(@CurrentUser() currentUser: User) {
    return this.enrollmentService.findAll(currentUser);
  }

  @Get('class/:classId')
  @RequirePermissions(
    Permission.STUDENT_READ,
  )
  findByClass(
    @Param('classId') classId: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.enrollmentService.findByClass(
      classId,
      currentUser,
    );
  }

  @Get('student/:studentId')
  @RequirePermissions(
    Permission.STUDENT_READ,
  )
  findByStudent(
    @Param('studentId') studentId: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.enrollmentService.findByStudent(
      studentId,
      currentUser,
    );
  }

  @Get(':id')
  @RequirePermissions(
    Permission.STUDENT_READ,
  )
  findOne(
    @Param('id') id: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.enrollmentService.findOne(id, currentUser);
  }

  @Delete(':id')
  @RequirePermissions(
    Permission.STUDENT_UPDATE,
  )
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  remove(@Param('id') id: string) {
    return this.enrollmentService.remove(id);
  }
}