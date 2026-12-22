import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role, type User } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';
import { AccessControlService } from '../auth/access-control.service';


import { UpdateClassDto } from './dto/update-class.dto';
import { CreateClassDto } from './dto/create-class.dto';

@Injectable()
export class ClassService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accessControl: AccessControlService,
  ) { }

  async create(createClassDto: CreateClassDto) {
    const existingClass =
      await this.prisma.class.findFirst({
        where: {
          name: createClassDto.name,
          academicYear:
            createClassDto.academicYear,
        },
      });

    if (existingClass) {
      throw new ConflictException(
        'A class with this name already exists for this academic year',
      );
    }

    // If a teacher was provided,
    // make sure the teacher exists.
    if (createClassDto.teacherId) {
      const teacher =
        await this.prisma.teacher.findUnique({
          where: {
            id: createClassDto.teacherId,
          },
        });

      if (!teacher) {
        throw new NotFoundException(
          'Teacher not found',
        );
      }
    }

    return this.prisma.class.create({
      data: {
        name: createClassDto.name,
        academicYear:
          createClassDto.academicYear,
        teacherId:
          createClassDto.teacherId,
      },
      include: {
        teacher: true,
      },
    });
  }

  async findAll(currentUser?: User) {
    let where: { id: { in: string[] } } | undefined;

    if (currentUser?.role === Role.TEACHER) {
      const classIds = await this.accessControl.getTeacherClassIds(currentUser.id);
      where = { id: { in: classIds } };
    }

    return this.prisma.class.findMany({
      where,
      include: {
        teacher: true,
        enrollments: true,
        classSubjects: {
          include: {
            subject: true,
            teacher: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string, currentUser?: User) {
    if (currentUser?.role === Role.TEACHER) {
      const classIds = await this.accessControl.getTeacherClassIds(currentUser.id);
      if (!classIds.includes(id)) {
        throw new ForbiddenException('You are not assigned to this class');
      }
    }

    const schoolClass =
      await this.prisma.class.findUnique({
        where: { id },
        include: {
          teacher: true,
          enrollments: {
            include: {
              student: true,
            },
          },
          classSubjects: {
            include: {
              subject: true,
              teacher: true,
            },
          },
        },
      });

    if (!schoolClass) {
      throw new NotFoundException(
        'Class not found',
      );
    }

    return schoolClass;
  }

  async update(
    id: string,
    updateClassDto: UpdateClassDto,
  ) {
    await this.findOne(id);

    if (updateClassDto.teacherId) {
      const teacher =
        await this.prisma.teacher.findUnique({
          where: {
            id: updateClassDto.teacherId,
          },
        });

      if (!teacher) {
        throw new NotFoundException(
          'Teacher not found',
        );
      }
    }

    return this.prisma.class.update({
      where: { id },
      data: updateClassDto,
      include: {
        teacher: true,
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    return this.prisma.class.delete({
      where: { id },
    });
  }
}