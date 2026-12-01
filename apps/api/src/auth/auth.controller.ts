import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { IsPassword } from '../common/password';
import { AuthService } from './auth.service';
import { Actor, AllowBeforePasswordChange, CurrentActor, Public } from './decorators';

class LoginBody {
  @IsString() @MaxLength(64) login: string;
  @IsString() @MaxLength(72) password: string;
  @IsOptional() @IsIn(['panel', 'mobile']) client?: 'panel' | 'mobile';
}
class RefreshBody {
  @IsString() @MaxLength(200) refreshToken: string;
}
class ChangePasswordBody {
  @IsString() @MaxLength(72) currentPassword: string;
  @IsPassword() newPassword: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  // Bitta markazdagi hamma o'quvchi bitta IP ortida bo'lishi mumkin
  @Public() @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post('login') @HttpCode(200)
  login(@Body() body: LoginBody) {
    return this.auth.login(body.login, body.password, body.client);
  }

  @Public() @Post('refresh') @HttpCode(200)
  refresh(@Body() body: RefreshBody) {
    return this.auth.refresh(body.refreshToken);
  }

  @AllowBeforePasswordChange() @Get('me')
  me(@CurrentActor() actor: Actor) {
    return this.auth.me(actor);
  }

  @AllowBeforePasswordChange() @Post('logout') @HttpCode(204)
  logout(@CurrentActor() actor: Actor) {
    return this.auth.logout(actor);
  }

  @AllowBeforePasswordChange() @Post('change-password') @HttpCode(204)
  changePassword(@CurrentActor() actor: Actor, @Body() body: ChangePasswordBody) {
    return this.auth.changePassword(actor, body.currentPassword, body.newPassword);
  }
}
