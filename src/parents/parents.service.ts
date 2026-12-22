import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role, type User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SAFE_USER_SELECT } from '../auth/constants/user-select';
import { CreateParentDto } from './dto/create-parent.dto';
import { UpdateParentDto } from './dto/update-parent.dto';

@Injectable()
export class ParentsService {
  constructor(private readonly prisma: PrismaService) {}

  create(createParentDto: CreateParentDto) {
    return 'This action adds a new parent';
  }

  findAll() {
    return this.prisma.parent.findMany({
      include: {
        user: { select: SAFE_USER_SELECT },
        students: {
          include: {
            student: true,
          },
        },
      },
      orderBy: {
        lastName: 'asc',
      },
    });
  }

  async findOne(id: string, currentUser: User) {
    const parent = await this.prisma.parent.findFirst({
      where: {
        OR: [{ id }, { userId: id }],
      },
      include: {
        user: { select: SAFE_USER_SELECT },
        students: {
          include: {
            student: true,
          },
        },
      },
    });

    if (!parent) {
      throw new NotFoundException('Parent not found');
    }

    if (
      currentUser.role === Role.PARENT &&
      parent.userId !== currentUser.id
    ) {
      throw new ForbiddenException('You can only access your own parent profile');
    }

    return parent;
  }

  update(id: string, updateParentDto: UpdateParentDto) {
    return `This action updates a #${id} parent`;
  }

  remove(id: string) {
    return `This action removes a #${id} parent`;
  }
}
