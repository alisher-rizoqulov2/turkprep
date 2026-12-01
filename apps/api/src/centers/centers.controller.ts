import {
  Body, ConflictException, Controller, Get, Header, HttpCode, NotFoundException, Param, ParseUUIDPipe, Patch, Post,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import {
  IsBoolean, IsDateString, IsDefined, IsInt, IsString, Matches, Max, MaxLength, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import { DataSource } from 'typeorm';
import type { CenterDto } from '@turkprep/shared';
import { Roles } from '../auth/decorators';
import { isUniqueViolation } from '../common/db-errors';
import { Center } from '../entities/center.entity';
import { User } from '../entities/user.entity';
import { ResetPasswordBody, UserAccountBody } from '../users/users.dto';
import { UsersService } from '../users/users.service';

/** Yuborilmasa tekshirilmaydi; null esa faqat nullable maydonlarda ruxsat etiladi */
const Optional = () => ValidateIf((_, v) => v !== undefined);
const OptionalNullable = () => ValidateIf((_, v) => v !== undefined && v !== null);

class CenterSettingsBody {
  @OptionalNullable() @IsDateString({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) expiresAt?: string | null;
  @OptionalNullable() @IsInt() @Min(0) @Max(1_000_000) studentLimit?: number | null;
  @Optional() @IsInt() @Min(0) @Max(1_000_000) aiMonthlyLimit?: number;
  @Optional() @IsInt() @Min(1) @Max(10) maxStudentDevices?: number;
  @Optional() @IsBoolean() forcePasswordChange?: boolean;
}

class CreateCenterBody extends CenterSettingsBody {
  @IsString() @Matches(/\S/) @MaxLength(120) name: string;
  @Matches(/^[a-z0-9]{2,20}$/, { message: 'Kod: 2-20 ta kichik lotin harfi yoki raqam' }) code: string;
  @IsDefined() @ValidateNested() @Type(() => UserAccountBody) admin: UserAccountBody;
}

class UpdateCenterBody extends CenterSettingsBody {
  @Optional() @IsString() @Matches(/\S/) @MaxLength(120) name?: string;
  @Optional() @IsBoolean() isActive?: boolean;
}

@Roles('super_admin')
@Controller('centers')
export class CentersController {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly users: UsersService,
  ) {}

  private async toDto(c: Center): Promise<CenterDto> {
    const studentCount = await this.db.getRepository(User).countBy({ centerId: c.id, role: 'student', isActive: true });
    const { createdAt: _createdAt, ...rest } = c;
    return { ...rest, studentCount };
  }

  private async find(id: string): Promise<Center> {
    const center = await this.db.getRepository(Center).findOneBy({ id });
    if (!center) throw new NotFoundException('Markaz topilmadi');
    return center;
  }

  @Get()
  async list(): Promise<CenterDto[]> {
    const centers = await this.db.getRepository(Center).find({ order: { createdAt: 'DESC' } });
    return Promise.all(centers.map((c) => this.toDto(c)));
  }

  /** Markaz va birinchi admini birga yaratiladi (yoki ikkalasi ham yaratilmaydi) */
  @Post()
  async create(@Body() body: CreateCenterBody): Promise<CenterDto> {
    const { admin, ...fields } = body;
    const center = await this.db.transaction(async (em) => {
      let saved: Center;
      try {
        saved = await em.save(Center, em.create(Center, { ...fields, name: fields.name.trim() }));
      } catch (e) {
        if (isUniqueViolation(e)) throw new ConflictException('Bu markaz kodi band');
        throw e;
      }
      await this.users.createInCenter(em, saved.id, { ...admin, role: 'center_admin' });
      return saved;
    });
    return this.toDto(await this.find(center.id));
  }

  @Patch(':id')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateCenterBody): Promise<CenterDto> {
    const center = await this.find(id);
    if (Object.keys(body).length) await this.db.getRepository(Center).update(center.id, body);
    return this.toDto(await this.find(id));
  }

  @Get(':id/admins')
  admins(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.listAdmins(id);
  }

  @Get(':id/admins/:userId/password') @Header('Cache-Control', 'no-store')
  adminPassword(@Param('id', ParseUUIDPipe) id: string, @Param('userId', ParseUUIDPipe) userId: string) {
    return this.users.revealAdminPassword(id, userId);
  }

  @Post(':id/admins/:userId/password') @HttpCode(204)
  resetAdminPassword(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: ResetPasswordBody,
  ) {
    return this.users.resetAdminPassword(id, userId, body.password);
  }

  @Post(':id/admins')
  async addAdmin(@Param('id', ParseUUIDPipe) id: string, @Body() body: UserAccountBody) {
    return this.db.transaction((em) => this.users.createInCenter(em, id, { ...body, role: 'center_admin' }));
  }
}
