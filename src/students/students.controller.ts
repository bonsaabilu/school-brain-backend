import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { Permission, Role, type User } from '@prisma/client';
import { StudentsService } from './students.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('students')
@UseGuards(JwtAuthGuard, PermissionGuard, RolesGuard)
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  @Post()
  @RequirePermissions(Permission.STUDENT_CREATE)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  create(@Body() createStudentDto: CreateStudentDto) {
    return this.studentsService.create(createStudentDto);
  }

  @Get()
  @RequirePermissions(Permission.STUDENT_READ)
  findAll(@CurrentUser() currentUser: User) {
    return this.studentsService.findAll(currentUser);
  }

  @Get(':id/subjects')
  @RequirePermissions(Permission.STUDENT_READ)
  getStudentSubjects(
    @Param('id') id: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.studentsService.getStudentSubjects(id, currentUser);
  }

  @Get('user/:userId')
  @RequirePermissions(Permission.STUDENT_READ)
  findByUserId(
    @Param('userId') userId: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.studentsService.findByUserId(userId, currentUser);
  }

  @Get(':id')
  @RequirePermissions(Permission.STUDENT_READ)
  findOne(@Param('id') id: string, @CurrentUser() currentUser: User) {
    return this.studentsService.findOne(id, currentUser);
  }

  @Patch(':id')
  @RequirePermissions(Permission.STUDENT_UPDATE)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.TEACHER)
  update(
    @Param('id') id: string,
    @Body() updateStudentDto: UpdateStudentDto,
    @CurrentUser() currentUser: User,
  ) {
    return this.studentsService.update(id, updateStudentDto, currentUser);
  }

  @Delete(':id')
  @RequirePermissions(Permission.STUDENT_DELETE)
  @Roles(Role.SUPER_ADMIN)
  remove(@Param('id') id: string) {
    return this.studentsService.remove(id);
  }
}
