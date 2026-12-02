/**
 * Mantém a interface dos serviços do Graduate desacoplada do envelope HTTP.
 * Reconhece o formato completo do TransformInterceptor do starter CInCoders.
 * Aceita o JSON legado durante uma eventual migração entre versões do backend.
 */
export interface ApiEnvelope<T> {
  statusCode: number;
  timestamp: string;
  path: string;
  data: T;
}

export function isApiEnvelope<T>(value: unknown): value is ApiEnvelope<T> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.statusCode === 'number'
    && Number.isInteger(candidate.statusCode)
    && candidate.statusCode >= 200 && candidate.statusCode < 300
    && typeof candidate.timestamp === 'string'
    && !Number.isNaN(Date.parse(candidate.timestamp))
    && typeof candidate.path === 'string'
    && candidate.path.startsWith('/')
    && Object.prototype.hasOwnProperty.call(candidate, 'data');
}

export function unwrapApiResponse<T>(body: unknown): T {
  return isApiEnvelope<T>(body) ? body.data : body as T;
}
