/**
 * Adaptação do Problem Details (RFC 7807) usado pelo starter NestJS CInCoders.
 * Não altera o contrato das respostas de sucesso do Graduate.
 */
import {
  ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ZodValidationException } from 'nestjs-zod';
import { ZodError } from 'zod';

export type GraduateErrorCode =
  | 'VALIDATION_FAILED' | 'NOT_FOUND' | 'ACCESS_DENIED'
  | 'CONFLICT' | 'EXTERNAL_SERVICE_UNAVAILABLE' | 'INTERNAL_ERROR';

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  code: GraduateErrorCode;
  timestamp: string;
  errors?: Record<string, string[]>;
}

const TITLES: Record<GraduateErrorCode, string> = {
  VALIDATION_FAILED: 'Dados inválidos',
  NOT_FOUND: 'Recurso não encontrado',
  ACCESS_DENIED: 'Acesso negado',
  CONFLICT: 'Conflito de dados',
  EXTERNAL_SERVICE_UNAVAILABLE: 'Serviço indisponível',
  INTERNAL_ERROR: 'Erro interno do servidor',
};

function statusCode(status: number): GraduateErrorCode {
  switch (status) {
    case 400: case 422: return 'VALIDATION_FAILED';
    case 404: return 'NOT_FOUND';
    case 401: case 403: return 'ACCESS_DENIED';
    case 409: return 'CONFLICT';
    case 503: return 'EXTERNAL_SERVICE_UNAVAILABLE';
    default: return 'INTERNAL_ERROR';
  }
}

function zodFields(error: ZodError): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'general';
    (errors[key] ??= []).push(issue.message);
  }
  return errors;
}

@Catch()
export class GraduateHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GraduateHttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: GraduateErrorCode = 'INTERNAL_ERROR';
    let detail = 'Erro interno do servidor.';
    let errors: Record<string, string[]> | undefined;

    const zodError = exception instanceof ZodError
      ? exception
      : exception instanceof ZodValidationException
        ? exception.getZodError()
        : undefined;

    if (zodError instanceof ZodError) {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      code = 'VALIDATION_FAILED';
      detail = 'Um ou mais campos precisam ser corrigidos.';
      errors = zodFields(zodError);
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      code = statusCode(status);
      const body = exception.getResponse();
      if (typeof body === 'string') {
        detail = body;
      } else if (typeof body === 'object' && body !== null && 'message' in body) {
        const message = (body as { message?: unknown }).message;
        detail = Array.isArray(message) ? message.map(String).join('; ')
          : typeof message === 'string' ? message : exception.message;
      } else {
        detail = exception.message;
      }
    }

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${request.method} ${request.url} -> ${status} ${code}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const problem: ProblemDetails = {
      type: `about:blank#${code.toLowerCase().replace(/_/g, '-')}`,
      title: TITLES[code], status, detail, instance: request.url,
      code, timestamp: new Date().toISOString(),
      ...(errors ? { errors } : {}),
    };
    response.status(status).header('Content-Type', 'application/problem+json').json(problem);
  }
}
