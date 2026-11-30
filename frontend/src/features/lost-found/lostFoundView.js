import { PERMISSIONS, ROLES, can } from '../../core/auth/rbac.js';
import {
  actionButton,
  card,
  escapeHtml,
  field,
  formCard
} from '../../core/utils/dom.js';

export function renderLostItemCard(item) {
  return card(`<div class="vibe-row"><h3>${escapeHtml(item.title)}</h3><span class="vibe-tag">${item.kind === 'lost' ? 'Kayıp' : 'Bulundu'}</span></div>
    <p class="vibe-meta">${escapeHtml(item.location)}</p>
    <p>${escapeHtml(item.detail)}</p>`);
}

export function renderLostFoundView(state) {
  const canCreate = can(state.actor, PERMISSIONS.LOST_FOUND_CREATE);
  const headerAction = state.form === 'lost-found' || state.actor?.role === ROLES.BUSINESS
    ? ''
    : canCreate
      ? actionButton(state.actor, 'İlan ekle', 'open-lost-found', '', false, PERMISSIONS.LOST_FOUND_CREATE)
      : '<button type="button" class="vibe-secondary" data-page="account">İlan vermek için giriş yap</button>';

  return `<div class="vibe-row"><h1>Kayıp Eşya</h1>${headerAction}</div>
    ${state.form === 'lost-found' && canCreate
      ? formCard(
          'lost-found',
          '<label>İlan türü<select name="kind" required><option value="lost">Eşyamı kaybettim</option><option value="found">Eşya buldum</option></select></label>'
          + field('Eşya adı', 'title', 'maxlength="60"')
          + field('Kaybolduğu veya bulunduğu yer', 'location', 'maxlength="80"')
          + field('Tarih ve kısa açıklama', 'detail', 'maxlength="140"'),
          'İlanı paylaş'
        )
      : ''}
    ${state.lostItems.length
      ? state.lostItems.map(renderLostItemCard).join('')
      : '<p class="vibe-meta">Henüz kayıp eşya ilanı bulunmuyor.</p>'}`;
}
