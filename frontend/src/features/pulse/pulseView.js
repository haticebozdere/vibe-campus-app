
import { PERMISSIONS, can } from '../../core/auth/rbac.js';
import {
  actionButton,
  card,
  escapeHtml,
  field,
  formCard
} from '../../core/utils/dom.js';

const STUDY_SPOTS = ['Biblion', 'Arabica', 'Brew Mood', 'Coffee', 'Merkez Kütüphane'];
const FILTER_OPTIONS = ['Tümü', 'Ders Çalışma Yeri', 'Yoğunluk', 'İndirim / Menü', 'Kesinti / Uyarı'];
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
const CUSTOM_PULSE_STORAGE_KEY = 'vibe_custom_pulse_posts_v1';

const SHOWCASE_DEMO_POSTS = [
  {
    id: 'demo_pulse_study_1',
    category: 'Ders Çalışma Yeri',
    place: 'Biblion',
    status: 'Ders çalışmaya elverişli',
    note: 'Üst kat sakin, prizli masalar boş ve ortam ders çalışmaya çok uygun',
    updatedAtTime: '14.40',
    votes: 6,
    voted: false
  },
  {
    id: 'demo_pulse_study_2',
    category: 'Ders Çalışma Yeri',
    place: 'Merkez Kütüphane',
    status: 'Kalabalık',
    note: '2. kat okuma salonu %85 dolu, zemin katta tek tük boş yer var',
    updatedAtTime: '15.20',
    votes: 8,
    voted: false
  },
  {
    id: 'demo_pulse_discount_1',
    category: 'İndirim / Menü',
    place: 'Cici',
    status: 'Aktif İndirim',
    note: 'Öğrenci menü çıkmış: Tavuk döner + ayran 220 TL',
    updatedAtTime: '13.20',
    votes: 5,
    voted: false
  },
  {
    id: 'demo_pulse_outage_1',
    category: 'Kesinti / Uyarı',
    place: 'Yeniköy',
    status: 'Aktif Uyarı',
    note: 'Yeniköy’de ana hat arızası nedeniyle su kesintisi var',
    updatedAtTime: '14.10',
    votes: 7,
    voted: false
  },
  {
    id: 'demo_pulse_discount_2',
    category: 'İndirim / Menü',
    place: 'Mavi Çatı',
    status: 'Aktif İndirim',
    note: 'Kahve + tatlı öğrenci kampanyası başladı, 210 TL (%20 indirimli)',
    updatedAtTime: '15.05',
    votes: 4,
    voted: false
  },
  {
    id: 'demo_pulse_outage_2',
    category: 'Kesinti / Uyarı',
    place: 'Kötekli',
    status: 'Aktif Uyarı',
    note: 'Kötekli üst mahallede planlı elektrik kesintisi (14.00 - 17.00)',
    updatedAtTime: '15.30',
    votes: 6,
    voted: false
  },
  {
    id: 'demo_pulse_discount_3',
    category: 'İndirim / Menü',
    place: 'Kötekli Çarşı',
    status: 'Aktif İndirim',
    note: 'Çarşı fırında akşam 19.00 sonrası tüm ürünlerde %30 öğrenci indirimi',
    updatedAtTime: '16.45',
    votes: 3,
    voted: false
  },
  {
    id: 'demo_pulse_outage_3',
    category: 'Kesinti / Uyarı',
    place: 'Kampüs Girişi',
    status: 'Aktif Uyarı',
    note: 'Kampüs ana girişinde yol çalışması var, ring seferleri 10 dk gecikmeli',
    updatedAtTime: '17.15',
    votes: 4,
    voted: false
  }
];

const FORM_PRESETS = {
  'Ders Çalışma Yeri': {
    title: '📚 Ders Çalışma Yeri Yoğunluğu Bildir',
    places: ['Biblion', 'Arabica', 'Brew Mood', 'Coffee', 'Merkez Kütüphane'],
    statuses: ['Ders çalışmaya elverişli', 'Kalabalık', 'Yer yok'],
    quickNotes: [
      'Üst kat sakin, prizli masalar boş',
      'Ortam sessiz, ders çalışmaya çok uygun',
      'Neredeyse tamamen dolu, yer bulmak zor'
    ],
    placePlaceholder: 'Veya farklı bir çalışma mekânı yaz...',
    notePlaceholder: 'Örn: Prizli masalar boş, ortam sessiz'
  },
  'Yoğunluk': {
    title: '👥 Kampüs İçi Yoğunluk Bildir',
    places: ['Öğrenci Sarayı', 'Mavi Çatı', 'Yemekhane', 'Merkez Kütüphane'],
    statuses: ['Sakin', 'Kalabalık', 'Yer yok'],
    quickNotes: [
      'Öğrenci Sarayı sakin, oturacak yer çok',
      'Yemekhane sırası kapıya kadar uzamış, yaklaşık 20 dk',
      'Mavi Çatı normal yoğunlukta'
    ],
    placePlaceholder: 'Veya farklı bir yer yaz...',
    notePlaceholder: 'Örn: Öğrenci Sarayı sakin, oturacak yer çok'
  },
  'İndirim / Menü': {
    title: '🏷️ İndirim veya Öğrenci Menü Bildir',
    places: ['Cici', 'Mavi Çatı', 'Kötekli Çarşı', 'Kampüs Kafe'],
    statuses: ['Aktif İndirim'],
    quickNotes: [
      'Öğrenci menü çıkmış: Tavuk döner + ayran 220 TL',
      'Kahve + tatlı öğrenci kampanyası başladı, 210 TL (%20 indirimli)',
      'Akşam 19.00 sonrası tüm ürünlerde %30 öğrenci indirimi'
    ],
    placePlaceholder: 'Veya işletme adı yaz...',
    notePlaceholder: 'Örn: Öğrenci menü çıkmış: Tavuk döner + ayran 220 TL'
  },
  'Kesinti / Uyarı': {
    title: '⚠️ Su, Elektrik veya Bölge Uyarısı Bildir',
    places: ['Yeniköy', 'Kötekli', 'Kampüs Girişi', 'Yurtlar Bölgesi'],
    statuses: ['Aktif Uyarı'],
    quickNotes: [
      'Yeniköy’de ana hat arızası nedeniyle su kesintisi var',
      'Kötekli üst mahallede planlı elektrik kesintisi (14.00 - 17.00)',
      'Kampüs ana girişinde yol çalışması var, ringler 10 dk gecikmeli'
    ],
    placePlaceholder: 'Veya bölge adı yaz...',
    notePlaceholder: 'Örn: Yeniköy’de su kesintisi var, sular kesik'
  }
};

const pulseUi = {
  selectedSpot: 'Biblion',
  filter: 'Tümü',
  query: '',
  formCategory: 'Ders Çalışma Yeri',
  formPlace: 'Biblion',
  formStatus: 'Ders çalışmaya elverişli',
  formNote: ''
};

function readCustomPosts() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(CUSTOM_PULSE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomPost(post) {
  try {
    if (typeof localStorage === 'undefined') return;
    const current = readCustomPosts();
    localStorage.setItem(CUSTOM_PULSE_STORAGE_KEY, JSON.stringify([post, ...current]));
  } catch {
    // ignore storage quota errors
  }
}

function toggleCustomPostVote(postId) {
  try {
    if (typeof localStorage === 'undefined') return false;
    const current = readCustomPosts();
    let found = false;
    const updated = current.map((item) => {
      if (item.id === postId) {
        found = true;
        const nextVoted = !item.voted;
        return {
          ...item,
          voted: nextVoted,
          votes: Math.max(1, Number(item.votes || 1) + (nextVoted ? 1 : -1))
        };
      }
      return item;
    });
    if (found) {
      localStorage.setItem(CUSTOM_PULSE_STORAGE_KEY, JSON.stringify(updated));
    }
    return found;
  } catch {
    return false;
  }
}

function getMergedPulseItems(state) {
  const customPosts = readCustomPosts();
  const existing = Array.isArray(state?.pulse) ? state.pulse : [];
  const seenIds = new Set();
  const merged = [];

  for (const item of [...customPosts, ...existing, ...SHOWCASE_DEMO_POSTS]) {
    if (!item || !item.id || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    merged.push(item);
  }
  return merged;
}

function formatDateDDMMYYYY(dateObj) {
  const dd = String(dateObj.getDate()).padStart(2, '0');
  const mo = String(dateObj.getMonth() + 1).padStart(2, '0');
  const yyyy = String(dateObj.getFullYear());
  return `${dd}/${mo}/${yyyy}`;
}

function formatTimeHHMM(dateObj) {
  const hh = String(dateObj.getHours()).padStart(2, '0');
  const mm = String(dateObj.getMinutes()).padStart(2, '0');
  return `${hh}.${mm}`;
}

function formatPulseTimestamp(item) {
  if (!item) return '';
  const now = new Date();
  const todayStr = formatDateDDMMYYYY(now);

  if (item.updatedAtMs && Number(item.updatedAtMs) > 0) {
    const postDateObj = new Date(Number(item.updatedAtMs));
    const postDateStr = formatDateDDMMYYYY(postDateObj);
    const postTimeStr = item.updatedAtTime || formatTimeHHMM(postDateObj);
    return postDateStr === todayStr ? postTimeStr : `${postDateStr} ${postTimeStr}`;
  }

  if (item.updatedAtDate && item.updatedAtTime) {
    return item.updatedAtDate === todayStr
      ? item.updatedAtTime
      : `${item.updatedAtDate} ${item.updatedAtTime}`;
  }

  return item.updatedAtTime || item.age || '';
}

function isOlderThanThreeHours(item) {
  if (!item) return false;
  if (String(item.id || '').startsWith('demo_pulse_')) return false;
  if (item.updatedAtMs && Number(item.updatedAtMs) > 0) {
    return Date.now() - Number(item.updatedAtMs) > THREE_HOURS_MS;
  }
  const todayStr = formatDateDDMMYYYY(new Date());
  if (item.updatedAtDate && item.updatedAtDate !== todayStr) {
    return true;
  }
  return false;
}

function formatBadgeText(category, status, stale = false) {
  const suffix = stale ? ' (Güncel değil)' : '';
  if (category === 'İndirim / Menü' || status === 'Aktif İndirim') {
    return `Aktif İndirim${suffix}`;
  }
  if (category === 'Kesinti / Uyarı' || status === 'Aktif Uyarı') {
    return `Aktif Uyarı${suffix}`;
  }
  return `Yoğunluk Durumu: ${status}${suffix}`;
}

function getSpotLiveInfo(spotName, pulseItems) {
  const normalized = spotName.trim().toLowerCase();
  const latestPost = (pulseItems || []).find(
    (item) => String(item.place || '').trim().toLowerCase().includes(normalized)
  );

  if (!latestPost) {
    return {
      name: spotName,
      known: false,
      stale: false,
      displayStatus: 'Yoğunluk Durumu: Bilinmiyor',
      time: '',
      note: 'Bu mekân için henüz güncel yoğunluk bilgisi paylaşılmadı.'
    };
  }

  const baseStatus = latestPost.status || 'Sakin';
  const stale = isOlderThanThreeHours(latestPost);
  const displayStatus = stale
    ? `Yoğunluk Durumu: ${baseStatus} (Güncel değil)`
    : `Yoğunluk Durumu: ${baseStatus}`;

  return {
    name: spotName,
    known: true,
    stale,
    rawStatus: baseStatus,
    displayStatus,
    time: formatPulseTimestamp(latestPost),
    note: latestPost.note || ''
  };
}

function getStatusBadgeStyle(status, { unknown = false, stale = false } = {}) {
  if (unknown || stale) {
    return 'background:#cbd5e1;color:#1e293b;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap;';
  }
  if (status === 'Yer yok' || status === 'Aktif Uyarı') {
    return 'background:#fca5a5;color:#3f0d0d;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap;';
  }
  if (status === 'Kalabalık') {
    return 'background:#fcd37f;color:#3b2504;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap;';
  }
  return 'background:#74e3b5;color:#0f291e;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap;';
}

function getCategoryTagStyle(category) {
  if (category === 'Kesinti / Uyarı') return 'background:#fee2e2;color:#7f1d1d;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;';
  if (category === 'İndirim / Menü') return 'background:#bbf7d0;color:#14532d;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;';
  if (category === 'Ders Çalışma Yeri') return 'background:#dbeafe;color:#1e3a8a;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;';
  return 'background:#bbf7d0;color:#14532d;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;';
}

function renderStudySpotResultHtml(state) {
  const allItems = getMergedPulseItems(state);
  const info = getSpotLiveInfo(pulseUi.selectedSpot, allItems);
  const badgeStyle = getStatusBadgeStyle(info.rawStatus, {
    unknown: !info.known,
    stale: info.stale
  });

  return `<div style="margin-top:14px;padding:14px;border-radius:12px;background:rgba(15,23,42,0.06);border:1px solid rgba(15,23,42,0.12);">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
      <strong style="font-size:16px;">${escapeHtml(info.name)}</strong>
      <span style="${badgeStyle}">${escapeHtml(info.displayStatus)}</span>
    </div>
    <p style="margin:8px 0 4px;font-size:14px;line-height:1.45;">${escapeHtml(info.note)}</p>
    ${info.known && info.time
      ? `<div class="vibe-meta" style="margin-top:6px;font-size:12px;font-weight:600;">🕒 Son güncellenme: ${escapeHtml(info.time)}</div>`
      : ''}
  </div>`;
}

function renderFilteredFormInnerHtml() {
  const preset = FORM_PRESETS[pulseUi.formCategory] || FORM_PRESETS['Ders Çalışma Yeri'];

  const headerWithClose = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
    <h3 style="margin:0;">${escapeHtml(preset.title)}</h3>
    <button type="button" data-action="close-form" data-close-pulse-form="true" aria-label="Formu kapat" title="Kapat" style="width:32px;height:32px;border-radius:999px;border:1px solid #cbd5e1;background:#f8fafc;color:#0f172a;font-size:16px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;line-height:1;">✕</button>
  </div>`;

  const categoryTabs = `<div style="margin-bottom:14px;">
    <div class="vibe-meta" style="margin-bottom:8px;font-weight:600;">1. Bildirim Kategorisi Seç:</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      ${Object.keys(FORM_PRESETS)
        .map(
          (cat) =>
            `<button type="button" data-form-cat="${escapeHtml(cat)}" class="${
              pulseUi.formCategory === cat ? 'vibe-action' : 'vibe-secondary'
            }" style="margin:0;">${escapeHtml(cat)}</button>`
        )
        .join('')}
    </div>
    <input type="hidden" name="category" value="${escapeHtml(pulseUi.formCategory)}" />
  </div>`;

  const isSelectedInPreset = preset.places.includes(pulseUi.formPlace);

  const placeDropdown = `<div style="margin-bottom:14px;">
    <label class="vibe-field" style="margin-bottom:10px;">
      <span>2. Listeden Mekân / Bölge Seç (Oka basıp seçin)</span>
      <select id="vibe-form-place-dropdown" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-size:14px;cursor:pointer;">
        ${preset.places
          .map(
            (p) =>
              `<option value="${escapeHtml(p)}" ${pulseUi.formPlace === p ? 'selected' : ''}>${escapeHtml(p)}</option>`
          )
          .join('')}
        <option value="__custom__" ${!isSelectedInPreset ? 'selected' : ''}>Diğer (Aşağıya kendim yazacağım)</option>
      </select>
    </label>
    <label class="vibe-field" style="margin-bottom:0;">
      <span>Mekân / Bölge Adı</span>
      <input id="vibe-form-place-input" name="place" value="${escapeHtml(pulseUi.formPlace)}" maxlength="45" placeholder="${escapeHtml(preset.placePlaceholder)}" />
    </label>
  </div>`;

  const statusDropdown = `<div style="margin-bottom:14px;">
    <label class="vibe-field" style="margin-bottom:0;">
      <span>3. Durum Etiketi Seç</span>
      <select id="vibe-form-status-dropdown" name="status" style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid #cbd5e1;background:#fff;color:#0f172a;font-size:14px;cursor:pointer;">
        ${preset.statuses
          .map(
            (st) =>
              `<option value="${escapeHtml(st)}" ${pulseUi.formStatus === st ? 'selected' : ''}>${escapeHtml(st)}</option>`
          )
          .join('')}
      </select>
    </label>
  </div>`;

  const quickNoteChips = preset.quickNotes?.length
    ? `<div style="margin-bottom:8px;">
        <div class="vibe-meta" style="margin-bottom:6px;font-size:12px;font-weight:600;">Hazır Örnek Mesaj Seç veya Aşağıya Yaz:</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${preset.quickNotes
            .map(
              (qNote) =>
                `<button type="button" data-quick-note="${escapeHtml(qNote)}" class="vibe-secondary" style="font-size:12px;padding:5px 10px;margin:0;text-align:left;">+ ${escapeHtml(qNote)}</button>`
            )
            .join('')}
        </div>
      </div>`
    : '';

  return `${headerWithClose}
    ${categoryTabs}
    ${placeDropdown}
    ${statusDropdown}
    ${quickNoteChips}
    ${field('4. Kısa Açıklama / Detay', 'note', `id="vibe-form-note-input" value="${escapeHtml(pulseUi.formNote)}" maxlength="140" placeholder="${escapeHtml(preset.notePlaceholder)}"`)}`;
}

function bindPulseControls() {
  if (typeof document === 'undefined' || document.body.dataset.pulseControlsBound) return;
  document.body.dataset.pulseControlsBound = 'true';

  const rerenderList = () => {
    const listEl = document.getElementById('vibe-pulse-list');
    if (listEl && window.__vibePulseState) {
      listEl.innerHTML = renderPulseListHtml(window.__vibePulseState);
    }
  };

  const rerenderSpotBox = () => {
    const spotResultEl = document.getElementById('vibe-study-spot-result');
    if (spotResultEl && window.__vibePulseState) {
      spotResultEl.innerHTML = renderStudySpotResultHtml(window.__vibePulseState);
    }
  };

  const rerenderFormPanel = () => {
    const formWrapper = document.getElementById('vibe-pulse-filtered-form-body');
    if (formWrapper) {
      formWrapper.innerHTML = renderFilteredFormInnerHtml();
    }
  };

  document.addEventListener(
    'submit',
    (e) => {
      const form = e.target;
      if (!form || !form.closest('#vibe-pulse-form-container')) return;

      e.preventDefault();
      e.stopImmediatePropagation();

      const placeInput = form.querySelector('#vibe-form-place-input');
      const statusSelect = form.querySelector('#vibe-form-status-dropdown');
      const noteInput = form.querySelector('#vibe-form-note-input');

      const category = pulseUi.formCategory || 'Yoğunluk';
      const place = String(placeInput?.value || pulseUi.formPlace || '').trim();
      const status = String(statusSelect?.value || pulseUi.formStatus || 'Sakin').trim();
      const rawNote = String(noteInput?.value || pulseUi.formNote || '').trim();

      if (!place) {
        if (placeInput) placeInput.focus();
        return;
      }

      const now = new Date();
      const newPost = {
        id: `custom_pulse_${Date.now()}`,
        category,
        place,
        status,
        note: rawNote || `${place} için güncel durum: ${status}`,
        updatedAtMs: now.getTime(),
        updatedAtDate: formatDateDDMMYYYY(now),
        updatedAtTime: formatTimeHHMM(now),
        age: 'Az önce',
        votes: 1,
        voted: true
      };

      saveCustomPost(newPost);

      if (window.__vibePulseState) {
        if (!Array.isArray(window.__vibePulseState.pulse)) {
          window.__vibePulseState.pulse = [];
        }
        window.__vibePulseState.pulse.unshift(newPost);
        window.__vibePulseState.form = '';
      }

      pulseUi.formNote = '';
      pulseUi.filter = 'Tümü';
      document.querySelectorAll('[data-pulse-filter]').forEach((btn) => {
        btn.className = btn.dataset.pulseFilter === 'Tümü' ? 'vibe-action' : 'vibe-secondary';
      });

      const box = document.getElementById('vibe-pulse-form-container');
      if (box) box.style.display = 'none';

      rerenderList();
      rerenderSpotBox();
    },
    true
  );

  document.addEventListener('click', (e) => {
    const closeBtn = e.target.closest('[data-close-pulse-form]');
    if (closeBtn) {
      const box = document.getElementById('vibe-pulse-form-container');
      if (box) box.style.display = 'none';
    }

    const voteBtn = e.target.closest('[data-action="vote"]');
    if (voteBtn && voteBtn.dataset.id?.startsWith('custom_pulse_')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      toggleCustomPostVote(voteBtn.dataset.id);
      rerenderList();
      return;
    }

    const filterBtn = e.target.closest('[data-pulse-filter]');
    if (filterBtn) {
      pulseUi.filter = filterBtn.dataset.pulseFilter;
      document.querySelectorAll('[data-pulse-filter]').forEach((btn) => {
        btn.className = btn.dataset.pulseFilter === pulseUi.filter ? 'vibe-action' : 'vibe-secondary';
      });
      rerenderList();
    }

    const formCatBtn = e.target.closest('[data-form-cat]');
    if (formCatBtn) {
      const nextCat = formCatBtn.dataset.formCat;
      const preset = FORM_PRESETS[nextCat];
      if (preset) {
        pulseUi.formCategory = nextCat;
        pulseUi.formPlace = preset.places[0] || '';
        pulseUi.formStatus = preset.statuses[0] || 'Sakin';
        pulseUi.formNote = '';
        rerenderFormPanel();
      }
    }

    const quickNoteBtn = e.target.closest('[data-quick-note]');
    if (quickNoteBtn) {
      pulseUi.formNote = quickNoteBtn.dataset.quickNote || '';
      const noteInput = document.getElementById('vibe-form-note-input');
      if (noteInput) {
        noteInput.value = pulseUi.formNote;
        noteInput.focus();
      }
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target && e.target.id === 'vibe-study-spot-select') {
      pulseUi.selectedSpot = e.target.value;
      rerenderSpotBox();
    }

    if (e.target && e.target.id === 'vibe-form-place-dropdown') {
      const val = e.target.value;
      const placeInput = document.getElementById('vibe-form-place-input');
      if (val === '__custom__') {
        pulseUi.formPlace = '';
        if (placeInput) {
          placeInput.value = '';
          placeInput.focus();
        }
      } else {
        pulseUi.formPlace = val;
        if (placeInput) placeInput.value = val;
      }
    }

    if (e.target && e.target.id === 'vibe-form-status-dropdown') {
      pulseUi.formStatus = e.target.value;
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'vibe-form-place-input') {
      pulseUi.formPlace = e.target.value;
    }

    if (e.target && e.target.id === 'vibe-form-note-input') {
      pulseUi.formNote = e.target.value;
    }

    if (e.target && e.target.id === 'vibe-pulse-search') {
      pulseUi.query = e.target.value || '';
      rerenderList();
    }
  });
}

export function renderPulseCard(item, actor) {
  const category = item.category || 'Yoğunluk';
  const baseStatus =
    item.status || (category === 'İndirim / Menü' ? 'Aktif İndirim' : 'Sakin');
  const stale = isOlderThanThreeHours(item);
  const statusLabel = formatBadgeText(category, baseStatus, stale);
  const formattedTime = formatPulseTimestamp(item);
  const timeText = formattedTime ? `Son güncellenme: ${formattedTime}` : item.age;
  const verifiedTag = item.votes >= 3
    ? ' <span style="color:#15803d;font-weight:700;">✓ Doğrulanmış</span>'
    : '';
  const isDemo = String(item.id || '').startsWith('demo_pulse_');

  return `<div style="margin-bottom:14px;">
    ${card(`<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="${getCategoryTagStyle(category)}">${escapeHtml(category)}</span>
          <h3 style="margin:0;">${escapeHtml(item.place)}</h3>
        </div>
        <span style="${getStatusBadgeStyle(baseStatus, { stale })}">${escapeHtml(statusLabel)}</span>
      </div>
      <p style="margin:8px 0 12px;line-height:1.45;">${escapeHtml(item.note)}</p>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
        <span class="vibe-meta">🕒 ${escapeHtml(timeText)} · ${item.votes} doğrulama${verifiedTag}</span>
        ${isDemo ? '' : actionButton(actor, item.voted ? 'Doğrulamayı geri al' : 'Ben de gördüm', 'vote', item.id, true, PERMISSIONS.PULSE_VOTE, item)}
      </div>`)}
  </div>`;
}

function renderPulseListHtml(state) {
  const q = pulseUi.query.trim().toLowerCase();
  let items = getMergedPulseItems(state);

  if (pulseUi.filter !== 'Tümü') {
    items = items.filter((item) => (item.category || 'Yoğunluk') === pulseUi.filter);
  }

  if (q) {
    items = items.filter(
      (item) =>
        String(item.place || '').toLowerCase().includes(q) ||
        String(item.note || '').toLowerCase().includes(q) ||
        String(item.status || '').toLowerCase().includes(q)
    );
  }

  return items.length
    ? items.map((item) => renderPulseCard(item, state.actor)).join('')
    : '<p class="vibe-meta" style="margin:12px 0;">Bu kategoride henüz durum bildirimi yok.</p>';
}

export function renderPulseView(state) {
  if (typeof window !== 'undefined') {
    window.__vibePulseState = state;
  }
  bindPulseControls();

  const filterBar = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0;">
    ${FILTER_OPTIONS.map(
      (opt) =>
        `<button type="button" data-pulse-filter="${escapeHtml(opt)}" class="${
          pulseUi.filter === opt ? 'vibe-action' : 'vibe-secondary'
        }" style="margin:0;">${escapeHtml(opt)}</button>`
    ).join('')}
  </div>`;

  const studySpotBox = `<div style="margin-top:22px;margin-bottom:18px;">
    ${card(`
      <h2 style="margin-top:0;margin-bottom:6px;font-size:18px;">📚 Ders Çalışmak İçin Uygun Yer Sorgula</h2>
      <p class="vibe-meta" style="margin-top:0;margin-bottom:12px;">Aşağıdaki listeden oka basarak mekân seçin; anlık yoğunluk durumu ve son güncellenme saati görünsün.</p>
      <label class="vibe-field" style="margin-bottom:0;">
        <span>Çalışma Mekânı Seçin</span>
        <select id="vibe-study-spot-select" style="width:100%;padding:11px 12px;border-radius:10px;border:1px solid #94a3b8;background:#fff;color:#0f172a;font-size:15px;font-weight:600;cursor:pointer;">
          ${STUDY_SPOTS.map(
            (name) =>
              `<option value="${escapeHtml(name)}" ${pulseUi.selectedSpot === name ? 'selected' : ''}>${escapeHtml(name)}</option>`
          ).join('')}
        </select>
      </label>
      <div id="vibe-study-spot-result">${renderStudySpotResultHtml(state)}</div>
    `)}
  </div>`;

  return `<div style="display:flex;flex-direction:column;gap:6px;">
    <h1 style="margin-bottom:4px;">Kampüs Nabzı</h1>
    <p style="margin-top:0;margin-bottom:12px;">Kampüs ve çevresindeki anlık yoğunluk, indirimler, kesinti uyarıları ve ders çalışma mekânları.</p>

    <div style="margin-bottom:14px;">
      ${actionButton(state.actor, 'Anlık Durum Bildir', 'open-pulse', '', false, PERMISSIONS.PULSE_CREATE)}
    </div>

    ${state.form === 'pulse' && can(state.actor, PERMISSIONS.PULSE_CREATE)
      ? `<div id="vibe-pulse-form-container" style="margin-bottom:18px;">
          ${formCard(
            'pulse',
            `<div id="vibe-pulse-filtered-form-body">${renderFilteredFormInnerHtml()}</div>`,
            'Nabızda Paylaş'
          )}
        </div>`
      : ''}

    <h2 style="font-size:18px;margin-top:8px;margin-bottom:4px;">Anlık Durum & Uyarı Akışı</h2>
    ${filterBar}
    <div style="margin-bottom:14px;">
      <input id="vibe-pulse-search" type="search" value="${escapeHtml(pulseUi.query)}" placeholder="Akışta ara (örn: Merkez Kütüphane, Cici, Yeniköy, sakin)..." style="width:100%;padding:11px 12px;border-radius:10px;border:1px solid #cbd5e1;" />
    </div>
    <div id="vibe-pulse-list">${renderPulseListHtml(state)}</div>

    ${studySpotBox}
  </div>`;
}
