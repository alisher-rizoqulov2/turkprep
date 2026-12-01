import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, configureApp } from './app.module';
import { loadConfig } from './config';

async function bootstrap() {
  const config = loadConfig();
  const app = await NestFactory.create<NestExpressApplication>(AppModule.register(config));
  configureApp(app);
  // Shu serverdagi Nginx ortida: haqiqiy mijoz IP si X-Forwarded-For dan olinadi (urinishlar cheklovi uchun).
  // Faqat mahalliy proksiga ishoniladi.
  if (config.trustProxy) app.set('trust proxy', 'loopback');
  app.enableCors({ origin: config.corsOrigins });
  app.enableShutdownHooks();
  if (config.host) await app.listen(config.port, config.host);
  else await app.listen(config.port);
  console.log(`API: http://${config.host ?? 'localhost'}:${config.port}`);
}
void bootstrap();
