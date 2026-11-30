import { PERMISSIONS, can } from '../../core/auth/rbac.js';
import {
  actionButton,
  card,
  escapeHtml,
  field,
  formCard
} from '../../core/utils/dom.js';

export function renderPulseCard(item, actor) {
  return card(`<div class="vibe-row"><h3>${escapeHtml(item.place)}</h3><span class="vibe-meta">${escapeHtml(item.age)}</span></div>
    <p>${escapeHtml(item.note)}</p>
    <div class="vibe-row">
      <span class="vibe-meta">${item.votes} doğrulama</span>
      ${actionButton(actor, item.voted ? 'Doğrulamayı geri al' : 'Ben de gördüm', 'vote', item.id, true, PERMISSIONS.PULSE_VOTE, item)}
    </div>`);
}

export function renderPulseView(state) {
  return `<h1>Kampüs Nabzı</h1><p>Öğrencilerin kampüsten paylaştığı son durumlar.</p>
    <div>${actionButton(state.actor, 'Durum paylaş', 'open-pulse', '', false, PERMISSIONS.PULSE_CREATE)}</div>
    ${state.form === 'pulse' && can(state.actor, PERMISSIONS.PULSE_CREATE)
      ? formCard('pulse', field('Kampüste neresi?', 'place', 'maxlength="45"') + field('Şu an durum nasıl?', 'note', 'maxlength="120"'), 'Durumu paylaş')
      : ''}
    ${state.pulse.length
      ? state.pulse.map((item) => renderPulseCard(item, state.actor)).join('')
      : '<p class="vibe-meta">Henüz paylaşılmış nabız durumu yok.</p>'}`;
}
