import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from '../ai/ai.service';
import { AccessControlService } from '../auth/access-control.service';
import { SAFE_USER_SELECT } from '../auth/constants/user-select';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';

@Injectable()
export class StudentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    private readonly accessControl: AccessControlService,
  ) {}

  create(createStudentDto: CreateStudentDto) {
    return 'This action adds a new student';
  }

  async findAll(currentUser: User) {
    let where: Prisma.StudentWhereInput | undefined;

    if (currentUser.role === Role.STUDENT) {
      where = { userId: currentUser.id };
    } else if (currentUser.role === Role.PARENT) {
      where = { parents: { some: { parent: { userId: currentUser.id } } } };
    } else if (currentUser.role === Role.TEACHER) {
      const classIds = await this.accessControl.getTeacherClassIds(currentUser.id);
      where = { enrollments: { some: { classId: { in: classIds } } } };
    }

    const students = await this.prisma.student.findMany({
      where,
      include: {
        user: { select: SAFE_USER_SELECT },
        attendances: true,
        grades: true,
        enrollments: {
          include: {
            class: {
              include: {
                teacher: true,
                classSubjects: {
                  include: {
                    subject: true,
                    teacher: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: {
        lastName: 'asc',
      },
    });

    // Automatically evaluate students who have not yet been evaluated by AI
    const unevaluated = students.filter(
      (s) => s.needsSupport === null || s.riskScore === null || s.riskScore === undefined,
    );

    if (unevaluated.length > 0) {
      await Promise.allSettled(
        unevaluated.map(async (student) => {
          try {
            const res = await this.aiService.evaluateStudentData(student);
            student.needsSupport = res.needs_support;
            student.riskScore = res.risk_probability;
          } catch (e) {
            // graceful fallback if AI service is temporarily offline
          }
        }),
      );
    }

    return students;
  }

  async findOne(id: string, currentUser: User) {
    await this.accessControl.assertCanAccessStudent(currentUser, id);

    const student = await this.prisma.student.findUnique({
      where: { id },
      include: {
        user: { select: SAFE_USER_SELECT },
        attendances: {
          include: {
            classSubject: {
              include: {
                subject: true,
                teacher: true,
              },
            },
            teacher: true,
          },
          orderBy: {
            date: 'desc',
          },
        },
        grades: {
          include: {
            classSubject: {
              include: {
                subject: true,
                teacher: true,
              },
            },
            teacher: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
        enrollments: {
          include: {
            class: {
              include: {
                teacher: true,
                classSubjects: {
                  include: {
                    subject: true,
                    teacher: true,
                  },
                },
              },
            },
          },
        },
        parents: {
          include: {
            parent: true,
          },
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // If student lacks AI evaluation, evaluate automatically
    if (student.needsSupport === null || student.riskScore === null || student.riskScore === undefined) {
      try {
        const res = await this.aiService.evaluateStudentData(student);
        student.needsSupport = res.needs_support;
        student.riskScore = res.risk_probability;
      } catch (e) {
        // continue
      }
    }

    return student;
  }

  async findByUserId(userId: string, currentUser: User) {
    if (currentUser.role === Role.STUDENT && currentUser.id !== userId) {
      throw new ForbiddenException('You can only access your own student record');
    }

    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        user: { select: SAFE_USER_SELECT },
        attendances: {
          include: {
            classSubject: {
              include: {
                subject: true,
                teacher: true,
              },
            },
            teacher: true,
          },
          orderBy: {
            date: 'desc',
          },
        },
        grades: {
          include: {
            classSubject: {
              include: {
                subject: true,
                teacher: true,
              },
            },
            teacher: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
        enrollments: {
          include: {
            class: {
              include: {
                teacher: true,
                classSubjects: {
                  include: {
                    subject: true,
                    teacher: true,
                  },
                },
              },
            },
          },
        },
        parents: {
          include: {
            parent: true,
          },
        },
      },
    });

    if (!student) {
      throw new NotFoundException(`Student profile for user ${userId} not found`);
    }

    await this.accessControl.assertCanAccessStudent(currentUser, student.id);

    if (student.needsSupport === null || student.riskScore === null || student.riskScore === undefined) {
      try {
        const res = await this.aiService.evaluateStudentData(student);
        student.needsSupport = res.needs_support;
        student.riskScore = res.risk_probability;
      } catch (e) {
        // continue
      }
    }

    return student;
  }

  async getStudentSubjects(studentId: string, currentUser: User) {
    const student = await this.findOne(studentId, currentUser);
    const subjectsMap = new Map<string, any>();

    for (const enr of student.enrollments || []) {
      for (const cs of enr.class?.classSubjects || []) {
        if (!subjectsMap.has(cs.id)) {
          subjectsMap.set(cs.id, {
            classSubjectId: cs.id,
            classId: enr.class?.id,
            className: enr.class?.name,
            academicYear: enr.class?.academicYear,
            subjectId: cs.subject?.id,
            subjectName: cs.subject?.name,
            subjectCode: cs.subject?.code,
            teacher: cs.teacher,
          });
        }
      }
    }

    return Array.from(subjectsMap.values());
  }

  async update(id: string, updateStudentDto: UpdateStudentDto, currentUser: User) {
    await this.accessControl.assertCanAccessStudent(currentUser, id);
    return `This action updates a #${id} student`;
  }

  remove(id: string) {
    return `This action removes a #${id} student`;
  }
}
