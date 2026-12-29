import { ExecutionContext, ForbiddenException, HttpException, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Permission, Role, type User } from '@prisma/client';
import request from 'supertest';

import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionGuard } from '../auth/guards/permission.guard';
import { AuthRateLimitGuard } from '../auth/guards/auth-rate-limit.guard';
import { TokenBlacklistService } from '../auth/token-blacklist.service';
import { JwtStrategy } from '../auth/strategies/jwt.strategy';
import { AccessControlService } from '../auth/access-control.service';
import { sanitizeUser, SAFE_USER_SELECT } from '../auth/constants/user-select';
import { AuthService } from '../auth/auth.service';
import { AuthController } from '../auth/auth.controller';
import { UsersController } from '../users/users.controller';
import { UsersService } from '../users/users.service';
import { StudentsController } from '../students/students.controller';
import { StudentsService } from '../students/students.service';
import { TeachersController } from '../teachers/teachers.controller';
import { TeachersService } from '../teachers/teachers.service';
import { ParentsController } from '../parents/parents.controller';
import { ParentsService } from '../parents/parents.service';
import { AiController } from '../ai/ai.controller';
import { AiService } from '../ai/ai.service';
import { ClassSubjectService } from '../class-subjects/class-subjects.service';
import { GradeService } from '../grades/grades.service';
import { AttendanceService } from '../attendances/attendances.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

const makeUser = (overrides: Partial<User> = {}): User => ({
  id: 'user-1',
  email: 'user@example.com',
  passwordHash: '$2b$12$secret_hash_should_never_leak',
  firstName: 'Test',
  lastName: 'User',
  role: Role.STUDENT,
  isActive: true,
  mustChangePassword: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('School Brain Security Audit Suite', () => {
  describe('1. Authentication, Token Revocation & Deactivated Users', () => {
    it('rejects revoked (logged-out) JWTs in JwtStrategy', async () => {
      const blacklist = new TokenBlacklistService();
      const prismaMock = {
        user: {
          findUnique: jest.fn().mockResolvedValue(makeUser()),
        },
      } as unknown as PrismaService;

      process.env.JWT_SECRET = 'test-secret-key';
      const strategy = new JwtStrategy(prismaMock, blacklist);

      blacklist.revoke('jti-123', Date.now() + 60_000);
      const result = await strategy.validate({ sub: 'user-1', jti: 'jti-123' });
      expect(result).toBeNull();
    });

    it('rejects deactivated users (isActive: false) even with a valid JWT', async () => {
      const blacklist = new TokenBlacklistService();
      const prismaMock = {
        user: {
          findUnique: jest.fn().mockResolvedValue(makeUser({ isActive: false })),
        },
      } as unknown as PrismaService;

      process.env.JWT_SECRET = 'test-secret-key';
      const strategy = new JwtStrategy(prismaMock, blacklist);

      const result = await strategy.validate({ sub: 'user-1', jti: 'jti-active' });
      expect(result).toBeNull();
    });

    it('blocks public self-registration as SUPER_ADMIN or ADMIN', async () => {
      const prismaMock = {
        user: { findUnique: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;
      const authService = new AuthService(
        prismaMock,
        { signAsync: jest.fn(), decode: jest.fn() } as any,
        {} as EmailService,
        new TokenBlacklistService(),
      );

      await expect(
        authService.register({
          email: 'attacker@example.com',
          firstName: 'Evil',
          lastName: 'User',
          role: Role.SUPER_ADMIN,
        }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        authService.register({
          email: 'attacker2@example.com',
          firstName: 'Evil',
          lastName: 'Admin',
          role: Role.ADMIN,
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('2. Role & Permission Guards', () => {
    it('denies STUDENT access to SUPER_ADMIN/ADMIN routes via RolesGuard', () => {
      const reflector = new Reflector();
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.SUPER_ADMIN]);
      const guard = new RolesGuard(reflector);

      const ctx = {
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({ user: makeUser({ role: Role.STUDENT }) }),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    });

    it('denies requests without required Permission via PermissionGuard', async () => {
      const reflector = new Reflector();
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Permission.USER_DELETE]);
      const prismaMock = {
        rolePermission: {
          findMany: jest.fn().mockResolvedValue([{ permission: Permission.USER_READ }]),
        },
      } as unknown as PrismaService;

      const guard = new PermissionGuard(reflector, prismaMock);
      const ctx = {
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({
          getRequest: () => ({ user: makeUser({ role: Role.ADMIN }) }),
        }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('3. IDOR & Relationship Ownership (AccessControlService)', () => {
    it('blocks a STUDENT from accessing another student profile', async () => {
      const prismaMock = {
        student: { findUnique: jest.fn().mockResolvedValue({ id: 'student-own' }) },
      } as unknown as PrismaService;
      const ac = new AccessControlService(prismaMock);

      await expect(
        ac.assertCanAccessStudent(makeUser({ id: 'u1', role: Role.STUDENT }), 'student-other'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks a PARENT from accessing another parent child record', async () => {
      const prismaMock = {
        parentStudent: { findMany: jest.fn().mockResolvedValue([{ studentId: 'child-1' }]) },
      } as unknown as PrismaService;
      const ac = new AccessControlService(prismaMock);

      await expect(
        ac.assertCanAccessStudent(makeUser({ id: 'p1', role: Role.PARENT }), 'child-other'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks a TEACHER from accessing a student not in their assigned classes', async () => {
      const prismaMock = {
        teacher: { findUnique: jest.fn().mockResolvedValue({ id: 'teacher-1' }) },
        class: { findMany: jest.fn().mockResolvedValue([{ id: 'class-1' }]) },
        enrollment: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;
      const ac = new AccessControlService(prismaMock);

      await expect(
        ac.assertCanAccessStudent(makeUser({ id: 't1', role: Role.TEACHER }), 'student-unrelated'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('4. Privilege Escalation & Response Sanitization', () => {
    it('prevents ADMIN from escalating user role to SUPER_ADMIN', async () => {
      const prismaMock = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'target-1',
            role: Role.STUDENT,
            email: 's@example.com',
            firstName: 'S',
            lastName: 'One',
            isActive: true,
            mustChangePassword: false,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
        },
      } as unknown as PrismaService;

      const usersService = new UsersService(prismaMock, {} as EmailService);
      await expect(
        usersService.update(
          'target-1',
          { role: Role.SUPER_ADMIN },
          makeUser({ id: 'admin-1', role: Role.ADMIN }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('never exposes passwordHash in SAFE_USER_SELECT or sanitizeUser', () => {
      expect((SAFE_USER_SELECT as Record<string, unknown>).passwordHash).toBeUndefined();
      const safe = sanitizeUser(makeUser());
      expect((safe as Record<string, unknown>).passwordHash).toBeUndefined();
      expect(safe.email).toBe('user@example.com');
    });
  });

  describe('5. HTTP Endpoint Protection (Unauthenticated -> 401)', () => {
    it('returns 401 Unauthorized when accessing /users, /students, /teachers, /parents, /ai/status, /auth/me without JWT', async () => {
      const moduleRef = await Test.createTestingModule({
        controllers: [
          AuthController,
          UsersController,
          StudentsController,
          TeachersController,
          ParentsController,
          AiController,
        ],
        providers: [
          { provide: AuthService, useValue: {} },
          { provide: UsersService, useValue: {} },
          { provide: StudentsService, useValue: {} },
          { provide: TeachersService, useValue: {} },
          { provide: ParentsService, useValue: {} },
          { provide: AiService, useValue: {} },
          { provide: PrismaService, useValue: { rolePermission: { findMany: jest.fn() } } },
          JwtAuthGuard,
          PermissionGuard,
          RolesGuard,
        ],
      }).compile();

      const app = moduleRef.createNestApplication();
      await app.init();

      await request(app.getHttpServer()).get('/users').expect(401);
      await request(app.getHttpServer()).get('/students').expect(401);
      await request(app.getHttpServer()).get('/teachers').expect(401);
      await request(app.getHttpServer()).get('/parents').expect(401);
      await request(app.getHttpServer()).get('/ai/status').expect(401);
      await request(app.getHttpServer()).post('/ai/evaluate-all').expect(401);
      await request(app.getHttpServer()).get('/auth/me').expect(401);

      await app.close();
    });
  });

  describe('6. Post-Remediation Verification: Extended IDOR, Logout & Rate Limiting', () => {
    it('blocks TEACHER from evaluating an unassigned student via AiService', async () => {
      const ac = {
        assertCanAccessStudent: jest.fn().mockRejectedValue(new ForbiddenException('Denied')),
      } as unknown as AccessControlService;
      const aiService = new AiService({} as any, {} as PrismaService, ac);

      await expect(
        aiService.evaluateStudentRisk('student-other', makeUser({ id: 't1', role: Role.TEACHER })),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks TEACHER from accessing another teacher profile or unassigned class-subject', async () => {
      const prismaMock = {
        teacher: {
          findFirst: jest.fn().mockResolvedValue({ id: 'teacher-2', userId: 'user-teacher-2' }),
        },
        classSubject: {
          findUnique: jest.fn().mockResolvedValue({ id: 'cs-1', teacherId: 'teacher-2' }),
        },
      } as unknown as PrismaService;
      const ac = {
        getTeacherIdForUser: jest.fn().mockResolvedValue('teacher-1'),
      } as unknown as AccessControlService;

      const teachersService = new TeachersService(prismaMock);
      await expect(
        teachersService.findOne('teacher-2', makeUser({ id: 'user-teacher-1', role: Role.TEACHER })),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        teachersService.findByUser('user-teacher-2', makeUser({ id: 'user-teacher-1', role: Role.TEACHER })),
      ).rejects.toThrow(ForbiddenException);

      const csService = new ClassSubjectService(prismaMock, ac);
      await expect(
        csService.findOne('cs-1', makeUser({ id: 'user-teacher-1', role: Role.TEACHER })),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks PARENT from accessing another parent profile and STUDENT from reading other grades/attendance', async () => {
      const prismaMock = {
        parent: {
          findFirst: jest.fn().mockResolvedValue({ id: 'parent-2', userId: 'user-parent-2' }),
        },
      } as unknown as PrismaService;
      const parentsService = new ParentsService(prismaMock);
      await expect(
        parentsService.findOne('parent-2', makeUser({ id: 'user-parent-1', role: Role.PARENT })),
      ).rejects.toThrow(ForbiddenException);

      const ac = {
        assertCanAccessStudent: jest.fn().mockRejectedValue(new ForbiddenException('Denied')),
      } as unknown as AccessControlService;
      const gradeService = new GradeService({} as PrismaService, {} as AiService, ac);
      const attendanceService = new AttendanceService({} as PrismaService, {} as AiService, ac);

      await expect(
        gradeService.findByStudent('student-2', makeUser({ id: 'user-1', role: Role.STUDENT })),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        attendanceService.findByStudent('student-2', makeUser({ id: 'user-1', role: Role.STUDENT })),
      ).rejects.toThrow(ForbiddenException);
    });

    it('revokes token jti on logout and rejects subsequent requests', async () => {
      const blacklist = new TokenBlacklistService();
      const jwtMock = {
        signAsync: jest.fn(),
        decode: jest.fn().mockReturnValue({ jti: 'jti-logout-1', exp: Math.floor(Date.now() / 1000) + 600 }),
      } as any;
      const prismaMock = {
        user: { findUnique: jest.fn().mockResolvedValue(makeUser()) },
      } as unknown as PrismaService;

      const authService = new AuthService(prismaMock, jwtMock, {} as EmailService, blacklist);
      authService.logout('fake.jwt.token');

      process.env.JWT_SECRET = 'test-secret-key';
      const strategy = new JwtStrategy(prismaMock, blacklist);
      const result = await strategy.validate({ sub: 'user-1', jti: 'jti-logout-1' });
      expect(result).toBeNull();
    });

    it('enforces rate limiting on auth endpoints via AuthRateLimitGuard', () => {
      process.env.AUTH_RATE_LIMIT_MAX = '3';
      const guard = new AuthRateLimitGuard();
      const ctx = {
        switchToHttp: () => ({
          getRequest: () => ({ method: 'POST', url: '/auth/login', ip: '1.2.3.4', headers: {} }),
        }),
      } as unknown as ExecutionContext;

      expect(guard.canActivate(ctx)).toBe(true);
      expect(guard.canActivate(ctx)).toBe(true);
      expect(guard.canActivate(ctx)).toBe(true);
      try {
        guard.canActivate(ctx);
        fail('Expected 429 Too Many Requests');
      } catch (err) {
        expect(err).toBeInstanceOf(HttpException);
        expect((err as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
      }
      delete process.env.AUTH_RATE_LIMIT_MAX;
    });
  });

  describe('7. Super Admin Login -> /auth/me -> Authorized & Unauthorized Flow', () => {
    it('completes Super Admin login, verifies GET /auth/me, allows /users, and blocks STUDENT with 403', async () => {
      const superAdminUser = makeUser({
        id: 'sa-1',
        email: 'superadmin@example.com',
        role: Role.SUPER_ADMIN,
        isActive: true,
      });
      const studentUser = makeUser({
        id: 'stu-1',
        email: 'student@example.com',
        role: Role.STUDENT,
        isActive: true,
      });

      const prismaMock = {
        user: {
          findUnique: jest.fn(({ where }: any) => {
            if (where.email === 'superadmin@example.com' || where.id === 'sa-1') {
              return Promise.resolve(superAdminUser);
            }
            if (where.id === 'stu-1') {
              return Promise.resolve(studentUser);
            }
            return Promise.resolve(null);
          }),
          findMany: jest.fn().mockResolvedValue([
            {
              id: superAdminUser.id,
              email: superAdminUser.email,
              firstName: superAdminUser.firstName,
              lastName: superAdminUser.lastName,
              role: superAdminUser.role,
              isActive: true,
              createdAt: new Date(),
            },
          ]),
        },
        rolePermission: {
          findMany: jest.fn(({ where }: any) => {
            if (where.role === Role.SUPER_ADMIN) {
              return Promise.resolve([{ permission: Permission.USER_READ }]);
            }
            return Promise.resolve([{ permission: Permission.STUDENT_READ }]);
          }),
        },
      } as unknown as PrismaService;

      const jwtMock = {
        signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
        decode: jest.fn(),
      } as any;

      const authService = new AuthService(
        prismaMock,
        jwtMock,
        {} as EmailService,
        new TokenBlacklistService(),
      );

      // Simulate getProfile (/auth/me) for Super Admin
      const profile = await authService.getProfile(superAdminUser);
      expect(profile.role).toBe(Role.SUPER_ADMIN);
      expect(profile.permissions).toContain(Permission.USER_READ);
      expect((profile as Record<string, unknown>).passwordHash).toBeUndefined();

      // Verify HTTP /auth/me and /users with mocked JwtAuthGuard injecting current user
      let activeUser: User = superAdminUser;
      const moduleRef = await Test.createTestingModule({
        controllers: [AuthController, UsersController],
        providers: [
          { provide: AuthService, useValue: authService },
          UsersService,
          { provide: EmailService, useValue: {} },
          { provide: PrismaService, useValue: prismaMock },
          PermissionGuard,
          RolesGuard,
        ],
      })
        .overrideGuard(JwtAuthGuard)
        .useValue({
          canActivate: (ctx: ExecutionContext) => {
            ctx.switchToHttp().getRequest().user = activeUser;
            return true;
          },
        })
        .compile();

      const app = moduleRef.createNestApplication();
      await app.init();

      // Super Admin -> /auth/me -> 200
      const meRes = await request(app.getHttpServer()).get('/auth/me').expect(200);
      expect(meRes.body.role).toBe('SUPER_ADMIN');
      expect(meRes.body.permissions).toContain('USER_READ');

      // Super Admin -> /users -> 200
      await request(app.getHttpServer()).get('/users').expect(200);

      // Student -> /users -> 403 Forbidden
      activeUser = studentUser;
      await request(app.getHttpServer()).get('/users').expect(403);

      await app.close();
    });
  });
});
