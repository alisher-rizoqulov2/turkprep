import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { IsIn, IsOptional } from 'class-validator';
import { Actor, CurrentActor, Roles } from '../auth/decorators';
import { CreateUserBody, ImportUsersBody, ResetPasswordBody, UpdateUserBody } from './users.dto';
import { UsersService } from './users.service';

class ListQuery {
  @IsOptional() @IsIn(['teacher', 'student']) role?: 'teacher' | 'student';
}

@Roles('center_admin')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@CurrentActor() actor: Actor, @Query() query: ListQuery) {
    return this.users.list(actor, query.role);
  }

  @Post()
  create(@CurrentActor() actor: Actor, @Body() body: CreateUserBody) {
    return this.users.createForActor(actor, body);
  }

  @Post('import')
  import(@CurrentActor() actor: Actor, @Body() body: ImportUsersBody) {
    return this.users.importForActor(actor, body.users);
  }

  @Patch(':id')
  update(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateUserBody) {
    return this.users.update(actor, id, body);
  }

  @Get(':id/password') @Header('Cache-Control', 'no-store')
  revealPassword(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    return this.users.revealPassword(actor, id);
  }

  @Post(':id/password') @HttpCode(204)
  resetPassword(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() body: ResetPasswordBody) {
    return this.users.resetPassword(actor, id, body.password);
  }
}
