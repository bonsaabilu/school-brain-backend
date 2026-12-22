import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    Post,
    Patch,
    Query,
    UseGuards,
} from '@nestjs/common';



import { CreateClassSubjectDto } from './dto/create-class-subject.dto';
import { UpdateClassSubjectDto } from './dto/update-class-subject.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';

import { RequirePermissions } from '../auth/decorators/permissions.decorator';

import { Permission, Role, type User } from '@prisma/client';
import { ClassSubjectService } from './class-subjects.service';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('class-subjects')
@UseGuards(JwtAuthGuard, PermissionGuard, RolesGuard)
export class ClassSubjectController {
    constructor(
        private readonly classSubjectService: ClassSubjectService,
    ) { }

    @Post()
    @RequirePermissions(
        Permission.SUBJECT_UPDATE,
    )
    @Roles(Role.SUPER_ADMIN, Role.ADMIN)
    create(
        @Body() dto: CreateClassSubjectDto,
    ) {
        return this.classSubjectService.create(dto);
    }

    @Get()
    @RequirePermissions(
        Permission.SUBJECT_READ,
    )
    findAll(@Query('classId') classId?: string, @CurrentUser() currentUser?: User) {
        return this.classSubjectService.findAll(classId, currentUser);
    }

    @Get(':id')
    @RequirePermissions(
        Permission.SUBJECT_READ,
    )
    findOne(@Param('id') id: string, @CurrentUser() currentUser?: User) {
        return this.classSubjectService.findOne(id, currentUser);
    }

    @Patch(':id')
    @RequirePermissions(
        Permission.SUBJECT_UPDATE,
    )
    @Roles(Role.SUPER_ADMIN, Role.ADMIN)
    update(
        @Param('id') id: string,
        @Body() dto: UpdateClassSubjectDto,
    ) {
        return this.classSubjectService.update(id, dto);
    }

    @Delete(':id')
    @RequirePermissions(
        Permission.SUBJECT_UPDATE,
    )
    @Roles(Role.SUPER_ADMIN, Role.ADMIN)
    remove(@Param('id') id: string) {
        return this.classSubjectService.remove(id);
    }
}