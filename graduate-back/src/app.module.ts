import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ZodValidationPipe } from 'nestjs-zod';
import { KeycloakGuard } from './auth/keycloak.guard';
import { RolesGuard } from './auth/roles.guard';
import { GraduateHttpExceptionFilter } from './common/filters/http-exception.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { validateEnv } from './config/env.validation';
import swaggerConfig from './config/swagger.config';
import { PrismaModule } from './database/prisma.module';
import { AlunosModule } from './modules/alunos/alunos.module';
import { CursosModule } from './modules/cursos/cursos.module';
import { DisciplinasModule } from './modules/disciplinas/disciplinas.module';
import { PainelModule } from './modules/painel/painel.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      load: [swaggerConfig],
    }),
    PrismaModule, AlunosModule, CursosModule, DisciplinasModule, PainelModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: GraduateHttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_GUARD, useClass: KeycloakGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_PIPE, useClass: ZodValidationPipe },
  ],
})
export class AppModule {}
