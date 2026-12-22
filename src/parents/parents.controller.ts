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
import { ParentsService } from './parents.service';
import { CreateParentDto } from './dto/create-parent.dto';
import { UpdateParentDto } from './dto/update-parent.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('parents')
@UseGuards(JwtAuthGuard, PermissionGuard, RolesGuard)
export class ParentsController {
  constructor(private readonly parentsService: ParentsService) {}

  @Post()
  @RequirePermissions(Permission.PARENT_CREATE)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  create(@Body() createParentDto: CreateParentDto) {
    return this.parentsService.create(createParentDto);
  }

  @Get()
  @RequirePermissions(Permission.PARENT_READ)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  findAll() {
    return this.parentsService.findAll();
  }

  @Get(':id')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.PARENT)
  findOne(@Param('id') id: string, @CurrentUser() currentUser: User) {
    return this.parentsService.findOne(id, currentUser);
  }

  @Patch(':id')
  @RequirePermissions(Permission.PARENT_UPDATE)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  update(@Param('id') id: string, @Body() updateParentDto: UpdateParentDto) {
    return this.parentsService.update(id, updateParentDto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.PARENT_DELETE)
  @Roles(Role.SUPER_ADMIN)
  remove(@Param('id') id: string) {
    return this.parentsService.remove(id);
  }
}
