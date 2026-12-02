import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../../src/auth/roles.guard';
import { PUBLIC_ROUTE } from '../../src/auth/public.decorator';
import { ROLES_KEY } from '../../src/auth/roles.decorator';

function scenario(roles: string[] | undefined, config: { public?: boolean; allowed?: string[] } = {}) {
  const reflector = {
    getAllAndOverride: vi.fn((key: string) => {
      if (key === PUBLIC_ROUTE) return config.public;
      if (key === ROLES_KEY) return config.allowed;
      return undefined;
    }),
  } as unknown as Reflector;
  const request = { roles };
  const context = {
    getClass: () => class Controller {},
    getHandler: () => function handler() {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { guard: new RolesGuard(reflector), context, reflector };
}

describe('CInCoders — autorização independente da autenticação', () => {
  it('preserva a rota de saúde pública sem exigir roles', () => {
    const { guard, context } = scenario(undefined, { public: true });
    expect(guard.canActivate(context)).toBe(true);
  });
  it('aceita NEAP como papel padrão', () => {
    const { guard, context } = scenario(['NEAP']);
    expect(guard.canActivate(context)).toBe(true);
  });
  it('aceita ADMIN como papel padrão', () => {
    const { guard, context } = scenario(['ADMIN']);
    expect(guard.canActivate(context)).toBe(true);
  });
  it('nega roles ausentes, sem liberar por omissão', () => {
    const { guard, context } = scenario(undefined);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
  it('nega usuário autenticado sem perfil autorizado', () => {
    const { guard, context } = scenario(['offline_access']);
    expect(() => guard.canActivate(context)).toThrow('Perfil sem permissão no NEAP');
  });
  it('respeita @Roles sem depender do papel padrão', () => {
    const { guard, context } = scenario(['NEAP'], { allowed: ['ADMIN'] });
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
  it('aceita @Roles quando o papel requerido está presente', () => {
    const { guard, context } = scenario(['ADMIN'], { allowed: ['ADMIN'] });
    expect(guard.canActivate(context)).toBe(true);
  });
});
