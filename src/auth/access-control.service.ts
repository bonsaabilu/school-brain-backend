import { ForbiddenException, Injectable } from '@nestjs/common';
import { Role, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Centralizes relationship-based authorization checks (teacher-class,
 * parent-child, and student self-ownership) across all domain services.
 */
@Injectable()
export class AccessControlService {
  constructor(private readonly prisma: PrismaService) {}

  isAdmin(role: Role): boolean {
    return role === Role.SUPER_ADMIN || role === Role.ADMIN;
  }

  async getTeacherIdForUser(userId: string): Promise<string | null> {
    const teacher = await this.prisma.teacher.findUnique({
      where: { userId },
      select: { id: true },
    });
    return teacher?.id ?? null;
  }

  async getStudentIdForUser(userId: string): Promise<string | null> {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      select: { id: true },
    });
    return student?.id ?? null;
  }

  async getParentChildIds(userId: string): Promise<string[]> {
    const links = await this.prisma.parentStudent.findMany({
      where: { parent: { userId } },
      select: { studentId: true },
    });
    return links.map((l) => l.studentId);
  }

  async getTeacherClassIds(userId: string): Promise<string[]> {
    const teacherId = await this.getTeacherIdForUser(userId);
    if (!teacherId) return [];

    const classes = await this.prisma.class.findMany({
      where: {
        OR: [
          { teacherId },
          { classSubjects: { some: { teacherId } } },
        ],
      },
      select: { id: true },
    });
    return classes.map((c) => c.id);
  }

  async getTeacherClassSubjectIds(userId: string): Promise<string[]> {
    const teacherId = await this.getTeacherIdForUser(userId);
    if (!teacherId) return [];

    const classSubjects = await this.prisma.classSubject.findMany({
      where: { teacherId },
      select: { id: true },
    });
    return classSubjects.map((cs) => cs.id);
  }

  async assertCanAccessStudent(currentUser: User, studentId: string): Promise<void> {
    if (this.isAdmin(currentUser.role)) {
      return;
    }

    if (currentUser.role === Role.STUDENT) {
      const ownId = await this.getStudentIdForUser(currentUser.id);
      if (ownId === studentId) return;
      throw new ForbiddenException('You can only access your own student record');
    }

    if (currentUser.role === Role.PARENT) {
      const childIds = await this.getParentChildIds(currentUser.id);
      if (childIds.includes(studentId)) return;
      throw new ForbiddenException('You can only access your registered children');
    }

    if (currentUser.role === Role.TEACHER) {
      const classIds = await this.getTeacherClassIds(currentUser.id);
      if (classIds.length === 0) {
        throw new ForbiddenException('You are not assigned to any classes');
      }
      const enrollment = await this.prisma.enrollment.findFirst({
        where: {
          studentId,
          classId: { in: classIds },
        },
        select: { id: true },
      });
      if (enrollment) return;
      throw new ForbiddenException('You can only access students in your assigned classes');
    }

    throw new ForbiddenException('Access denied');
  }
}
