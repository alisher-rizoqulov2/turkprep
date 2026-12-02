import { DynamicModule, Module, ValidationPipe, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import helmet from 'helmet';
import { TelegramRecoveryController } from './auth/telegram-recovery.controller';
import { AuthController } from './auth/auth.controller';
import { AuthGuard } from './auth/auth.guard';
import { AuthService } from './auth/auth.service';
import { CentersController } from './centers/centers.controller';
import { CredentialsVault } from './common/credentials-vault';
import { AssignmentsController } from './learning/assignments.controller';
import { AssignmentsService } from './learning/assignments.service';
import { DashboardController } from './learning/dashboard.controller';
import { GroupsController } from './learning/groups.controller';
import { MyController } from './learning/my.controller';
import { InsightsController } from './learning/insights.controller';
import { InsightsService } from './learning/insights.service';
import { TeachingService } from './learning/teaching.service';
import { ResultsService } from './learning/results.service';
import { OverviewService } from './learning/overview.service';
import { MAX_AUDIO_BYTES, MediaController } from './learning/media.controller';
import { MediaSigner } from './learning/media-signer';
import { SpeechService } from './learning/speech.service';
import { StudentController } from './learning/student.controller';
import { AdminTestsController, LibraryController } from './learning/tests.controller';
import { NoticesController } from './notices.controller';
import { SupportController } from './support.controller';
import { HealthController } from './health.controller';
import { typeormOptions } from './typeorm.options';
import { UsersController } from './users/users.controller';
import { UsersService } from './users/users.service';

@Module({})
export class AppModule {
  static register(config: { databaseUrl: string; jwtSecret: string; credentialsKey: string }): DynamicModule {
    const vault = new CredentialsVault(config.credentialsKey);
    return {
      module: AppModule,
      imports: [
        TypeOrmModule.forRoot(typeormOptions(config.databaseUrl)),
        JwtModule.register({ secret: config.jwtSecret, signOptions: { expiresIn: '15m', algorithm: 'HS256' } }),
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 600 }]),
      ],
      controllers: [
        AuthController, TelegramRecoveryController, CentersController, UsersController, GroupsController, AdminTestsController,
        LibraryController, AssignmentsController, MyController, DashboardController,
        StudentController, InsightsController, HealthController, MediaController, SupportController, NoticesController,
      ],
      providers: [
        AuthService,
        UsersService,
        AssignmentsService,
        ResultsService,
        OverviewService,
        TeachingService,
        InsightsService,
        { provide: CredentialsVault, useValue: vault },
        { provide: MediaSigner, useValue: new MediaSigner(config.jwtSecret) },
        { provide: SpeechService, useValue: new SpeechService() },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_GUARD, useClass: AuthGuard },
      ],
    };
  }
}

/** main.ts va testlar bir xil sozlamadan foydalanadi */
export function configureApp(app: INestApplication): void {
  app.use(helmet());
  (app as NestExpressApplication).useBodyParser('json', { limit: '1mb' });
  (app as NestExpressApplication).useBodyParser('raw', { type: ['audio/mpeg', 'audio/mp4'], limit: MAX_AUDIO_BYTES });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
}
