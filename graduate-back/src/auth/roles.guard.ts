import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PUBLIC_ROUTE } from './public.decorator';
import { ROLES_KEY } from './roles.decorator';

/**
 * Autorização independente da validação do token, como no starter CInCoders.
 * Preserva o comportamento atual: rotas sem @Roles exigem NEAP ou ADMIN.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [
      context.getHandler(), context.getClass(),
    ]);
    if (isPublic) return true;

    const allowed = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(), context.getClass(),
    ]) ?? ['NEAP', 'ADMIN'];

    const request = context.switchToHttp().getRequest<Request & { roles?: string[] }>();
    // Negar por padrão. Só confiar em roles anexadas pelo guard de autenticação.
    const roles = request.roles ?? [];
    if (!allowed.some((role) => roles.includes(role))) {
      throw new ForbiddenException('Perfil sem permissão no NEAP');
    }
    return true;
  }
}
