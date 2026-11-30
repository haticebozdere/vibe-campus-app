import { createId, createValidationError } from '../core/utils/id.js';
import { PERMISSIONS, can } from '../core/auth/rbac.js';

export function createOfferService(adapter) {
  return {
    async list() {
      const items = await adapter.list('offers');
      return items.map((item, idx) => ({
        ...item,
        id: item.id ? String(item.id) : `offer_${idx}`,
        saved: Boolean(item.saved)
      }));
    },

    async create(input, actor) {
      if (!can(actor, PERMISSIONS.OFFER_CREATE) || !actor?.businessId) {
        throw createValidationError('Kampanya yayınlamak için onaylı işletme hesabı gerekli.');
      }
      const business = await adapter.getById('businesses', actor.businessId);
      if (!business?.approved) {
        throw createValidationError('Yayın için uygulama sahibinin onayı bekleniyor.');
      }

      const title = String(input?.title || '').trim();
      const detail = String(input?.detail || '').trim();
      if (!title) throw createValidationError('Zorunlu alanları doldur.', 'title');
      if (!detail) throw createValidationError('Zorunlu alanları doldur.', 'detail');

      return adapter.create('offers', {
        id: createId('offer'),
        businessId: business.id,
        creatorId: actor.id,
        title: title.slice(0, 60),
        detail: detail.slice(0, 140),
        saved: false
      });
    },

    async update(id, input, actor) {
      const current = await adapter.getById('offers', id);
      if (!current) {
        throw createValidationError('Kampanya bulunamadı.');
      }
      if (!can(actor, PERMISSIONS.OFFER_EDIT_OWN, current)) {
        throw createValidationError('Bu kampanyayı düzenleme yetkin yok.');
      }
      const business = await adapter.getById('businesses', actor.businessId);
      if (!business?.approved) {
        throw createValidationError('Yayın için uygulama sahibinin onayı bekleniyor.');
      }

      const title = String(input?.title || '').trim();
      const detail = String(input?.detail || '').trim();
      if (!title) throw createValidationError('Zorunlu alanları doldur.', 'title');
      if (!detail) throw createValidationError('Zorunlu alanları doldur.', 'detail');

      return adapter.update('offers', current.id, {
        title: title.slice(0, 60),
        detail: detail.slice(0, 140)
      });
    },

    async toggleSave(id, actor) {
      if (!can(actor, PERMISSIONS.OFFER_SAVE)) {
        throw createValidationError('Kampanya kaydetmek için öğrenci girişi yap.');
      }
      const current = await adapter.getById('offers', id);
      if (!current) {
        throw createValidationError('Kampanya bulunamadı.');
      }

      const nextSaved = !current.saved;
      const updated = await adapter.update('offers', current.id, { saved: nextSaved });
      return {
        offer: updated,
        message: nextSaved ? 'Kampanya kaydedildi.' : 'Kampanya kaydı kaldırıldı.'
      };
    }
  };
}
