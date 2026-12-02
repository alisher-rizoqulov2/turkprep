import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, ValidateNested,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { normalizePhone } from '../common/phone';
import { IsPassword } from '../common/password';

export class UserAccountBody {
  @Matches(/^[a-zA-Z0-9_-]{3,32}$/, { message: "Login: 3-32 ta lotin harfi, raqam, _ yoki -" })
  username: string;

  @IsPassword() password: string;

  @IsString() @IsNotEmpty() @Matches(/\S/) @MaxLength(120) fullName: string;
}

export class CreateUserBody extends UserAccountBody {
  @IsIn(['teacher', 'student']) role: 'teacher' | 'student';

  @IsOptional() @Transform(({ value }) => typeof value === 'string' ? normalizePhone(value) : value)
  @Matches(/^\+[1-9]\d{7,14}$/) phone?: string;
}

export class ImportUsersBody {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => CreateUserBody)
  users: CreateUserBody[];
}

export class UpdateUserBody {
  @IsOptional() @IsString() @Matches(/\S/) @MaxLength(120) fullName?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @Transform(({ value }) => typeof value === 'string' ? normalizePhone(value) : value)
  @Matches(/^\+[1-9]\d{7,14}$/) phone?: string | null;
}

export class ResetPasswordBody {
  @IsPassword() password: string;
}
