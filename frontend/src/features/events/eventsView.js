import { PERMISSIONS, can } from '../../core/auth/rbac.js';
import {
  buildIcsContent,
  buildIcsDataUri,
  buildIcsFilename,
  parseEventSchedule
} from '../../core/utils/calendar.js';
import {
  actionButton,
  card,
  escapeHtml,
  field,
  formCard
} from '../../core/utils/dom.js';

function renderCalendarLink(item) {
  if (item.approved === false || !item.title) return '';
  try {
    const startDate = parseEventSchedule(item.schedule, item.detail);
    const descriptionParts = [item.club || 'VIBE Kulüp Etkinliği', item.detail].filter(Boolean);
    const icsContent = buildIcsContent({
      title: item.title,
      location: item.detail || '',
      description: descriptionParts.join(' · '),
      startDate,
      durationMinutes: 60,
      uid: item.id ? `${item.id}@vibe-campus.app` : undefined
    });
    const href = buildIcsDataUri(icsContent);
    const filename = buildIcsFilename(item.title);
    return `<a class="vibe-secondary" style="text-decoration:none" href="${escapeHtml(href)}" download="${escapeHtml(filename)}">Takvime Ekle (.ics)</a>`;
  } catch {
    return '';
  }
}

export function renderEventCard(item, actor) {
  const clubMeta = item.schedule
    ? `${escapeHtml(item.club || 'Fotoğrafçılık Kulübü')} · ${escapeHtml(item.schedule)}`
    : escapeHtml(item.club || 'Fotoğrafçılık Kulübü');
  const participantCount = Number.isFinite(Number(item.participantCount))
    ? Math.max(0, Number(item.participantCount))
    : 0;
  const calendarLink = renderCalendarLink(item);
  const joinBtn = actionButton(
    actor,
    item.joined ? 'Katılmaktan vazgeç' : 'Etkinliğe katıl',
    'event',
    item.id,
    true,
    PERMISSIONS.EVENT_JOIN,
    item
  );

  return card(`<p class="vibe-meta">${clubMeta}</p>
    <h3>${escapeHtml(item.title)}</h3>
    <p class="vibe-meta">${escapeHtml(item.detail)}</p>
    <p class="vibe-meta">${escapeHtml(`${participantCount} katılımcı`)}</p>
    <div class="vibe-row">${joinBtn}${calendarLink}</div>`);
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
          + field('Tarih ve saat', 'schedule', 'maxlength="60" placeholder="Örn: 2027-01-10 14:00 veya Cumartesi 16:30"')
          + field('Yer ve detay', 'detail', 'maxlength="80"'),
          'Duyuruyu paylaş'
        )
      : ''}
    ${ordered.length
      ? ordered.map((item) => renderEventCard(item, state.actor)).join('')
      : '<p class="vibe-meta">Henüz kulüp etkinliği bulunmuyor.</p>'}`;
}
