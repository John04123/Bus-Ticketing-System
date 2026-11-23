import {
  Module,
  Injectable,
  Controller,
  Get,
  Post,
  Patch,
  Param,
  ParseIntPipe,
  Body,
  Query,
  Req,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { hash } from 'bcryptjs';
import { User } from '../database/entities';
import { RegisterDto, UpdateUserDto, ListQuery } from '../common/dtos';
import { Admin, Public } from '../auth/auth.module';

@Injectable()
export class UsersService {
  constructor(private db: DataSource) {}
  async list(q: ListQuery) {
    const [data, total] = await this.db
      .getRepository(User)
      .findAndCount({
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        order: { userId: 'ASC' },
      });
    return { data, total, page: q.page, limit: q.limit };
  }
  async one(id: number, actor: User) {
    if (actor.role !== 'administrator' && actor.userId !== id) {
      throw new ForbiddenException();
    }
    const user = await this.db.getRepository(User).findOneBy({ userId: id });
    if (!user) {
      throw new NotFoundException('User not found.');
    }
    return user;
  }
  async create(body: RegisterDto) {
    const repo = this.db.getRepository(User);
    const user = await repo.save(
      repo.create({
        ...body,
        email: body.email.trim().toLowerCase(),
        password: await hash(body.password, 12),
        role: 'passenger',
      }),
    );
    const { password, ...safe } = user;
    return safe;
  }
  async update(id: number, body: UpdateUserDto, actor: User) {
    await this.one(id, actor);
    const values: any = { ...body };
    if (body.email) {
      values.email = body.email.trim().toLowerCase();
    }
    if (body.password) {
      values.password = await hash(body.password, 12);
    }
    if (Object.keys(values).length) {
      await this.db.getRepository(User).update(id, values);
    }
    return this.one(id, actor);
  }
}

@Controller('users')
export class UsersController {
  constructor(private service: UsersService) {}

  @Admin()
  @Get()
  list(@Query()
  q: ListQuery) {
    return this.service.list(q);
  }

  @Get(':id')
  one(@Param('id', ParseIntPipe)
  id: number, @Req()
  req: any) {
    return this.service.one(id, req.user);
  }

  @Public()
  @Post()
  create(@Body()
  body: RegisterDto) {
    return this.service.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe)
    id: number,
    @Body()
    body: UpdateUserDto,
    @Req()
    req: any,
  ) {
    return this.service.update(id, body, req.user);
  }
}

@Module({ controllers: [UsersController], providers: [UsersService] })
export class UsersModule {}
