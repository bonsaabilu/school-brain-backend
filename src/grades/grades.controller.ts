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

import { GradeService } from './grades.service';

import { CreateGradeDto } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';

import { Permission, Role } from '@prisma/client';
import type { User } from '@prisma/client';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('grades')
@UseGuards(JwtAuthGuard, PermissionGuard, RolesGuard)
export class GradeController {
  constructor(
    private readonly gradeService: GradeService,
  ) { }

  @Post()
  @RequirePermissions(
    Permission.GRADE_CREATE,
  )
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.TEACHER)
  create(
    @Body() dto: CreateGradeDto,
    @CurrentUser() currentUser: User,
  ) {
    return this.gradeService.create(
      dto,
      currentUser,
    );
  }

  @Get()
  @RequirePermissions(
    Permission.GRADE_READ,
  )
  findAll(@CurrentUser() currentUser: User) {
    return this.gradeService.findAll(currentUser);
  }

  @Get('student/:studentId')
  @RequirePermissions(
    Permission.GRADE_READ,
  )
  findByStudent(
    @Param('studentId') studentId: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.gradeService.findByStudent(
      studentId,
      currentUser,
    );
  }

  @Get('class-subject/:classSubjectId')
  @RequirePermissions(
    Permission.GRADE_READ,
  )
  findByClassSubject(
    @Param('classSubjectId')
    classSubjectId: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.gradeService.findByClassSubject(
      classSubjectId,
      currentUser,
    );
  }

  @Get(':id')
  @RequirePermissions(
    Permission.GRADE_READ,
  )
  findOne(
    @Param('id') id: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.gradeService.findOne(id, currentUser);
  }

  @Patch(':id')
  @RequirePermissions(
    Permission.GRADE_UPDATE,
  )
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.TEACHER)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateGradeDto,
    @CurrentUser() currentUser: User,
  ) {
    return this.gradeService.update(
      id,
      dto,
      currentUser,
    );
  }

  @Delete(':id')
  @RequirePermissions(
    Permission.GRADE_DELETE,
  )
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.TEACHER)
  remove(
    @Param('id') id: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.gradeService.remove(
      id,
      currentUser,
    );
  }
}