import { createId, createValidationError } from '../core/utils/id.js';
import { PERMISSIONS, can } from '../core/auth/rbac.js';

const CATEGORY_STATUS = {
  'Ders Çalışma Yeri': ['Ders çalışmaya elverişli', 'Kalabalık', 'Yer yok'],
  'Yoğunluk': ['Sakin', 'Kalabalık', 'Yer yok'],
  'İndirim / Menü': ['Aktif İndirim'],
  'Kesinti / Uyarı': ['Aktif Uyarı']
};

export function createPulseService(adapter) {
  return {
    async list() {
      const items = await adapter.list('pulse');
      return items.map((item, idx) => ({
        ...item,
        id: item.id ? String(item.id) : `pulse_${idx}`,
        votes: Math.max(0, Number(item.votes) || 0),
        voted: Boolean(item.voted)
      }));
    },

    async create(input, actor) {
      if (!can(actor, PERMISSIONS.PULSE_CREATE)) {
        throw createValidationError('Durum paylaşmak için öğrenci girişi yap.');
      }
      const place = String(input?.place || '').trim();
      const category = String(input?.category || 'Yoğunluk').trim();
      const status = String(input?.status || 'Sakin').trim();
      const note = String(input?.note || '').trim();
      if (!Object.hasOwn(CATEGORY_STATUS, category)) {
        throw createValidationError('Geçerli bir kategori seç.', 'category');
      }
      if (!CATEGORY_STATUS[category].includes(status)) {
        throw createValidationError('Geçerli bir durum seç.', 'status');
      }
      if (!place) throw createValidationError('Zorunlu alanları doldur.', 'place');


      return adapter.create('pulse', {
        id: createId('pulse'),
        creatorId: actor.id,
        place: place.slice(0, 45),
        category,
        status,
        note: (note || `${place} için güncel durum: ${status}`).slice(0, 140),
        updatedAtMs: Date.now(),
        age: 'Az önce',
        votes: 0,
        voted: false
      });
    },

    async toggleVote(id, actor) {
      if (!can(actor, PERMISSIONS.PULSE_VOTE)) {
        throw createValidationError('Doğrulamak için öğrenci girişi yap.');
      }
      const current = await adapter.getById('pulse', id);
      if (!current) {
        throw createValidationError('Nabız kaydı bulunamadı.');
      }

      const nextVoted = !current.voted;
      const nextVotes = Math.max(0, (Number(current.votes) || 0) + (nextVoted ? 1 : -1));
      const updated = await adapter.update('pulse', current.id, {
        voted: nextVoted,
        votes: nextVotes
      });

      return {
        item: updated,
        message: nextVoted ? 'Durumu doğruladın.' : 'Doğrulama kaldırıldı.'
      };
    }
  };
}
