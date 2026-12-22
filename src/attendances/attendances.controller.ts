import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';



import { CreateAttendanceDto } from './dto/create-attendance.dto';
import { UpdateAttendanceDto } from './dto/update-attendance.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';

import { Permission, Role } from '@prisma/client';
import type { User } from '@prisma/client';
import { AttendanceService } from './attendances.service';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('attendance')
@UseGuards(JwtAuthGuard, PermissionGuard, RolesGuard)
export class AttendanceController {
  constructor(
    private readonly attendanceService: AttendanceService,
  ) { }

  @Post()
  @RequirePermissions(
    Permission.ATTENDANCE_CREATE,
  )
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.TEACHER)
  create(
    @Body() dto: CreateAttendanceDto,
    @CurrentUser() currentUser: User,
  ) {
    return this.attendanceService.create(
      dto,
      currentUser,
    );
  }

  @Get()
  @RequirePermissions(
    Permission.ATTENDANCE_READ,
  )
  findAll(@CurrentUser() currentUser: User) {
    return this.attendanceService.findAll(currentUser);
  }

  @Get('student/:studentId')
  @RequirePermissions(
    Permission.ATTENDANCE_READ,
  )
  findByStudent(
    @Param('studentId') studentId: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.attendanceService.findByStudent(
      studentId,
      currentUser,
    );
  }

  @Get('class-subject/:classSubjectId')
  @RequirePermissions(
    Permission.ATTENDANCE_READ,
  )
  findByClassSubject(
    @Param('classSubjectId')
    classSubjectId: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.attendanceService.findByClassSubject(
      classSubjectId,
      currentUser,
    );
  }

  @Get(':id')
  @RequirePermissions(
    Permission.ATTENDANCE_READ,
  )
  findOne(
    @Param('id') id: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.attendanceService.findOne(id, currentUser);
  }

  @Patch(':id')
  @RequirePermissions(
    Permission.ATTENDANCE_UPDATE,
  )
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.TEACHER)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAttendanceDto,
    @CurrentUser() currentUser: User,
  ) {
    return this.attendanceService.update(
      id,
      dto,
      currentUser,
    );
  }

  @Delete(':id')
  @RequirePermissions(
    Permission.ATTENDANCE_DELETE,
  )
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.TEACHER)
  remove(
    @Param('id') id: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.attendanceService.remove(
      id,
      currentUser,
    );
  }
}