import { createId, createValidationError } from '../core/utils/id.js';
import { PERMISSIONS, can } from '../core/auth/rbac.js';

export function createEventService(adapter) {
  return {
    async list() {
      const items = await adapter.list('events');
      return items.map((item, idx) => ({
        ...item,
        id: item.id ? String(item.id) : `event_${idx}`,
        schedule: String(item.schedule || ''),
        participantCount: Number.isFinite(Number(item.participantCount))
          ? Math.max(0, Number(item.participantCount))
          : 0,
        joined: Boolean(item.joined),
        featured: Boolean(item.featured)
      }));
    },

    async createClubEvent(input, actor) {
      if (!can(actor, PERMISSIONS.EVENT_PUBLISH_CLUB)) {
        throw createValidationError('Kulüp duyurusu oluşturma yetkin yok.');
      }
      const title = String(input?.title || '').trim();
      const detail = String(input?.detail || '').trim();
      const schedule = String(input?.schedule || '').trim().slice(0, 60);
      if (!title) throw createValidationError('Zorunlu alanları doldur.', 'title');
      if (!detail) throw createValidationError('Zorunlu alanları doldur.', 'detail');

      return adapter.create('events', {
        id: createId('event'),
        creatorId: actor.id,
        clubId: actor.clubIds?.[0] || 'club_photography',
        club: 'Fotoğrafçılık Kulübü',
        schedule,
        title: title.slice(0, 60),
        detail: detail.slice(0, 80),
        participantCount: 0,
        joined: false,
        featured: false
      });
    },

    async toggleJoin(id, actor) {
      if (!can(actor, PERMISSIONS.EVENT_JOIN)) {
        throw createValidationError('Etkinliğe katılmak için öğrenci girişi yap.');
      }
      const current = await adapter.getById('events', id);
      if (!current) {
        throw createValidationError('Etkinlik bulunamadı.');
      }
      const nextJoined = !current.joined;
      const updated = await adapter.update('events', current.id, { joined: nextJoined });
      return {
        event: updated,
        message: nextJoined ? 'Etkinliğe katıldın.' : 'Etkinlik kaydın kaldırıldı.'
      };
    }
  };
}
