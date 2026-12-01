import { createId, createValidationError } from '../core/utils/id.js';
import { PERMISSIONS, can } from '../core/auth/rbac.js';

const VALID_KINDS = new Set(['lost', 'found']);

export function createLostFoundService(adapter) {
  return {
    async list() {
      const items = await adapter.list('lost-found');
      return items.map((item, idx) => ({
        ...item,
        id: item.id ? String(item.id) : `lf_${idx}`
      }));
    },

    async remove(id, actor) {
      const item = await adapter.getById('lost-found', id);
      if (!item) throw createValidationError('İlan bulunamadı.');
      if (!can(actor, PERMISSIONS.LOST_FOUND_DELETE_OWN, item)) {
        throw createValidationError('Bu ilanı silme yetkin yok.');
      }
      return adapter.remove('lost-found', item.id);
    },

    async create(input, actor) {
      if (!can(actor, PERMISSIONS.LOST_FOUND_CREATE)) {
        throw createValidationError('İlan eklemek için öğrenci girişi yap.');
      }
      const kind = String(input?.kind || '').trim();
      const title = String(input?.title || '').trim();
      const location = String(input?.location || '').trim();
      const detail = String(input?.detail || '').trim();

      if (!VALID_KINDS.has(kind)) {
        throw createValidationError('Geçerli bir ilan türü seç.', 'kind');
      }
      if (!title) throw createValidationError('Zorunlu alanları doldur.', 'title');
      if (!location) throw createValidationError('Zorunlu alanları doldur.', 'location');
      if (!detail) throw createValidationError('Zorunlu alanları doldur.', 'detail');

      return adapter.create('lost-found', {
        id: createId('lf'),
        creatorId: actor.id,
        kind,
        title: title.slice(0, 60),
        location: location.slice(0, 80),
        detail: detail.slice(0, 140)
      });
    }
  };
}
