import { PERMISSIONS, can } from '../../core/auth/rbac.js';
import {
  actionButton,
  card,
  escapeHtml,
  field,
  formCard
} from '../../core/utils/dom.js';

export function renderEventCard(item, actor) {
  const clubMeta = item.schedule
    ? `${escapeHtml(item.club || 'Fotoğrafçılık Kulübü')} · ${escapeHtml(item.schedule)}`
    : escapeHtml(item.club || 'Fotoğrafçılık Kulübü');

  return card(`<p class="vibe-meta">${clubMeta}</p>
    <h3>${escapeHtml(item.title)}</h3>
    <p class="vibe-meta">${escapeHtml(item.detail)}</p>
    <div>${actionButton(actor, item.joined ? 'Katılmaktan vazgeç' : 'Etkinliğe katıl', 'event', item.id, true, PERMISSIONS.EVENT_JOIN, item)}</div>`);
}

export function renderEventsView(state) {
  const canPublishClub = can(state.actor, PERMISSIONS.EVENT_PUBLISH_CLUB);
  const clubEvents = state.events.filter((e) => !e.featured);
  const featuredEvents = state.events.filter((e) => e.featured);
  const ordered = [...clubEvents, ...featuredEvents];

  return `<h1>Kulüp Etkinlikleri</h1>
    <div>${canPublishClub ? actionButton(state.actor, 'Kulüp duyurusu oluştur', 'open-event', '', true, PERMISSIONS.EVENT_PUBLISH_CLUB) : ''}</div>
    ${canPublishClub && state.form === 'event'
      ? formCard(
          'event',
          '<p class="vibe-meta">Fotoğrafçılık Kulübü adına</p>'
          + field('Etkinlik adı', 'title', 'maxlength="60"')
          + field('Gün, saat ve yer', 'detail', 'maxlength="80"'),
          'Duyuruyu paylaş'
        )
      : ''}
    ${ordered.length
      ? ordered.map((item) => renderEventCard(item, state.actor)).join('')
      : '<p class="vibe-meta">Henüz kulüp etkinliği bulunmuyor.</p>'}`;
}
