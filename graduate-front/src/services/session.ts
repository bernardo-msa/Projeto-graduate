/**
 * Requisições autenticadas. Isola a política de sessão do React e facilita
 * verificar expiração e HTTP 401 sem depender do Keycloak real nos testes.
 *
 * POST/PATCH/PUT/DELETE nunca são repetidos automaticamente: o servidor pode
 * ter persistido a operação antes de uma falha de rede/autorização.
 */
export interface SessionCredentials {
  accessToken?: string;
  /** Identidade OIDC para não compartilhar renovação entre usuários diferentes. */
  identity?: string;
  /** Unix timestamp, em segundos, informado pelo OIDC. */
  expiresAt?: number;
  renew: () => Promise<string | undefined>;
}

const pendingRenewals = new Map<string, Promise<string | undefined>>();

/** Compartilha uma renovação entre requisições simultâneas da mesma aplicação. */
export function renewOnce(session: SessionCredentials): Promise<string | undefined> {
  const identity = session.identity ?? "default-session";
  let pending = pendingRenewals.get(identity);
  if (!pending) {
    pending = Promise.resolve()
      .then(() => session.renew())
      .finally(() => { pendingRenewals.delete(identity); });
    pendingRenewals.set(identity, pending);
  }
  return pending;
}

function withBearer(options: RequestInit, token: string): RequestInit {
  // Headers aceita objetos, pares e Headers; não perde cabeçalhos personalizados.
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return { ...options, headers };
}

/**
 * Renova antecipadamente (30 s) e, para GET/HEAD, tenta uma única renovação
 * e uma única repetição em resposta a 401. Não repete operações de escrita.
 */
export async function fetchWithSession(
  url: string,
  options: RequestInit,
  session: SessionCredentials,
  fetcher: typeof fetch = fetch,
  nowMs: () => number = Date.now,
): Promise<Response> {
  let accessToken = session.accessToken;
  const expiresSoon = session.expiresAt != null && session.expiresAt * 1000 - nowMs() <= 30_000;
  if (!accessToken || expiresSoon) {
    try {
      accessToken = await renewOnce(session);
    } catch {
      throw new Error('Sessão expirada. Faça login novamente.');
    }
  }
  if (!accessToken) throw new Error('Sessão expirada. Faça login novamente.');

  const send = (token: string) => fetcher(url, withBearer(options, token));
  const initial = await send(accessToken);
  const method = (options.method ?? 'GET').toUpperCase();
  if (initial.status !== 401 || (method !== 'GET' && method !== 'HEAD')) return initial;

  let replacement: string | undefined;
  try {
    replacement = await renewOnce(session);
  } catch { /* O chamador exibirá a resposta original de autorização. */ }
  if (!replacement || replacement === accessToken) return initial;
  return send(replacement);
}
