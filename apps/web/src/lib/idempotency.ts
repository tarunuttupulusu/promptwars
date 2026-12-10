const keyCache = new Map<string, { fingerprint: string; key: string }>();

function stableFingerprint(payload: unknown): string {
  try {
    return JSON.stringify(payload ?? null);
  } catch {
    return String(payload);
  }
}

export function getIdempotencyKey(scope: string, payload?: unknown): string {
  const fingerprint = stableFingerprint(payload);
  const existing = keyCache.get(scope);
  if (existing && existing.fingerprint === fingerprint) {
    return existing.key;
  }
  const key =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `idem_${crypto.randomUUID()}`
      : `idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  keyCache.set(scope, { fingerprint, key });
  return key;
}

export function clearIdempotencyScope(scope: string): void {
  keyCache.delete(scope);
}
