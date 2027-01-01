import 'reflect-metadata';
import type { Request, Response } from 'express';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from '../src/app.module';

let expressApp: any;
let initialization: Promise<any> | undefined;

async function getExpressApp(): Promise<any> {
  if (!initialization) {
    initialization = (async () => {
      const app = await NestFactory.create(AppModule, { bufferLogs: true });
      app.use(helmet());
      app.setGlobalPrefix('api/v1');
      app.enableCors({
        origin: (process.env.CORS_ORIGINS ?? '')
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
        credentials: true,
      });
      app.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
          transformOptions: { enableImplicitConversion: true },
        }),
      );
      const swaggerConfig = new DocumentBuilder()
        .setTitle('NEXUS CHAT API')
        .setDescription('Custom backend API for NEXUS CHAT')
        .setVersion('0.1.0')
        .addBearerAuth()
        .build();
      SwaggerModule.setup(
        'api/docs',
        app,
        SwaggerModule.createDocument(app, swaggerConfig),
      );
      await app.init();
      return app.getHttpAdapter().getInstance();
    })();
  }
  expressApp = await initialization;
  return expressApp;
}

export default async function handler(req: Request, res: Response): Promise<void> {
  try {
    const server = await getExpressApp();
    server(req, res);
  } catch (error) {
    res.status(500).json({
      statusCode: 500,
      message: 'NEXUS CHAT API initialization failed',
    });
  }
}
