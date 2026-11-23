import {
  Module,
  Global,
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  SetMetadata,
  Controller,
  Post,
  Get,
  Body,
  Req,
  Inject,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { compare } from 'bcryptjs';
import { User } from '../database/entities';
import { LoginDto } from '../common/dtos';

export const Public = () => SetMetadata('public', true);
export const Admin = () => SetMetadata('admin', true);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private jwt: JwtService,
    private db: DataSource,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    if (this.reflector.getAllAndOverride('public', [ctx.getHandler(), ctx.getClass()])) {
      return true;
    }
    const req = ctx.switchToHttp().getRequest();
    const match = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!match) {
      throw new UnauthorizedException('A Bearer token is required.');
    }
    try {
      const payload = await this.jwt.verifyAsync(match[1]);
      req.user = await this.db.getRepository(User).findOneBy({ userId: payload.sub });
      if (!req.user) {
        throw new Error();
      }
    } catch {
      throw new UnauthorizedException(
        'Your session is invalid or expired. Please log in.',
      );
    }
    if (
      this.reflector.getAllAndOverride('admin', [ctx.getHandler(), ctx.getClass()]) &&
      req.user.role !== 'administrator'
    ) {
      throw new ForbiddenException('Administrator access is required.');
    }
    return true;
  }
}

@Injectable()
export class AuthService {
  constructor(
    private db: DataSource,
    private jwt: JwtService,
  ) {}
  async login(body: LoginDto) {
    const user = await this.db
      .getRepository(User)
      .createQueryBuilder('u')
      .addSelect('u.password')
      .where('u.email = :email', { email: body.email.toLowerCase().trim() })
      .getOne();
    // A fixed valid hash keeps unknown-account checks computationally comparable.
    const valid = await compare(
      body.password,
      user?.password || '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
    );
    if (!user || !valid) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    const { password, ...safe } = user;
    return {
      accessToken: await this.jwt.signAsync({ sub: user.userId }),
      tokenType: 'Bearer',
      expiresIn: 3600,
      user: safe,
    };
  }
}

@Controller('auth')
export class AuthController {
  constructor(private service: AuthService) {}

  @Public()
  @Post('login')
  login(@Body()
  body: LoginDto) {
    return this.service.login(body);
  }

  @Get('me')
  me(@Req()
  req: any) {
    return req.user;
  }
}

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: process.env.JWT_SECRET,
        signOptions: { expiresIn: '1h', algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthGuard],
  exports: [JwtModule, AuthGuard],
})
export class AuthModule {}
