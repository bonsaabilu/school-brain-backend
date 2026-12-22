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


import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';

import { RequirePermissions } from '../auth/decorators/permissions.decorator';

import { Permission, Role, type User } from '@prisma/client';
import { ClassService } from './classes.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('classes')
@UseGuards(JwtAuthGuard, PermissionGuard, RolesGuard)
export class ClassController {
  constructor(
    private readonly classService: ClassService,
  ) { }

  @Post()
  @RequirePermissions(
    Permission.CLASS_CREATE,
  )
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  create(
    @Body() createClassDto: CreateClassDto,
  ) {
    return this.classService.create(
      createClassDto,
    );
  }

  @Get()
  @RequirePermissions(
    Permission.CLASS_READ,
  )
  findAll(@CurrentUser() currentUser: User) {
    return this.classService.findAll(currentUser);
  }

  @Get(':id')
  @RequirePermissions(
    Permission.CLASS_READ,
  )
  findOne(@Param('id') id: string, @CurrentUser() currentUser: User) {
    return this.classService.findOne(id, currentUser);
  }

  @Patch(':id')
  @RequirePermissions(
    Permission.CLASS_UPDATE,
  )
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  update(
    @Param('id') id: string,
    @Body() updateClassDto: UpdateClassDto,
  ) {
    return this.classService.update(
      id,
      updateClassDto,
    );
  }

  @Delete(':id')
  @RequirePermissions(
    Permission.CLASS_DELETE,
  )
  @Roles(Role.SUPER_ADMIN)
  remove(@Param('id') id: string) {
    return this.classService.remove(id);
  }
}