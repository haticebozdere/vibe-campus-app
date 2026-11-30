export function createId(prefix = 'vibe') {
  try {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return `${prefix}_${globalThis.crypto.randomUUID()}`;
    }
  } catch {
    // Güvenli olmayan HTTP/LAN bağlamlarında yedek üretece düş
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

/**
 * Eski vibe_plans_v5 kayıtlarındaki id'siz planlar için kararlı ve çakışmasız kimlik üretir.
 */
export function createLegacyPlanId(item, index) {
  const raw = `${item?.title || ''}|${item?.date || ''}|${item?.time || ''}|${item?.place || ''}|${index}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `plan_legacy_${(hash >>> 0).toString(36)}_${index}`;
}

/**
 * Yalnızca yerel demo işletme kayıtları için açık metin parola saklamayı önleyen özetleyici.
 * Not: Üretim ortamında parola hashleme ve doğrulama tamamen backend sorumluluğundadır.
 * LAN/HTTP bağlamında `crypto.subtle` tanımsız veya kısıtlıysa deterministik JS yedeğine düşer.
 */
export async function hashDemoSecret(secret) {
  const value = String(secret ?? '');
  try {
    if (globalThis.crypto?.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(value);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // LAN/HTTP güvenli olmayan bağlamda yedek özetleyici devreye girer
  }

  let h1 = 2166136261;
  let h2 = 33554467;
  for (let i = 0; i < value.length; i += 1) {
    const c = value.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ (c + i), 2246822519);
  }
  return `demo_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function createValidationError(message, field = null) {
  const error = new Error(message);
  error.name = 'ValidationError';
  if (field) {
    error.field = field;
  }
  return error;
}
