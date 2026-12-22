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
import { TeachersService } from './teachers.service';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { UpdateTeacherDto } from './dto/update-teacher.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('teachers')
@UseGuards(JwtAuthGuard, PermissionGuard, RolesGuard)
export class TeachersController {
  constructor(private readonly teachersService: TeachersService) {}

  @Post()
  @RequirePermissions(Permission.TEACHER_CREATE)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  create(@Body() createTeacherDto: CreateTeacherDto) {
    return this.teachersService.create(createTeacherDto);
  }

  @Get()
  @RequirePermissions(Permission.TEACHER_READ)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  findAll() {
    return this.teachersService.findAll();
  }

  @Get('user/:userId')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.TEACHER)
  findByUser(
    @Param('userId') userId: string,
    @CurrentUser() currentUser: User,
  ) {
    return this.teachersService.findByUser(userId, currentUser);
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.TEACHER)
  findOne(@Param('id') id: string, @CurrentUser() currentUser: User) {
    return this.teachersService.findOne(id, currentUser);
  }

  @Patch(':id')
  @RequirePermissions(Permission.TEACHER_UPDATE)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  update(@Param('id') id: string, @Body() updateTeacherDto: UpdateTeacherDto) {
    return this.teachersService.update(id, updateTeacherDto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.TEACHER_DELETE)
  @Roles(Role.SUPER_ADMIN)
  remove(@Param('id') id: string) {
    return this.teachersService.remove(id);
  }
}
