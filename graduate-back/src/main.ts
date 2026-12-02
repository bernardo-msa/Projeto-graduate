import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  app.setGlobalPrefix('graduate/api/v1');
  app.enableCors({ origin: configService.get<string>('FRONTEND_ORIGIN'), methods: 'GET,HEAD,POST,PATCH,DELETE' });
  const config = new DocumentBuilder()
    .setTitle(configService.get<string>('swagger.title', 'Graduate API — MVP'))
    .setDescription(configService.get<string>('swagger.description', 'API do NEAP. Rotas acadêmicas exigem JWT Keycloak.'))
    .setVersion(configService.get<string>('swagger.version', '0.1.0')).addBearerAuth().build();
  SwaggerModule.setup(configService.get<string>('swagger.path', 'api/docs'), app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(configService.get('PORT', 3000)));
}
bootstrap();
