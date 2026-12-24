import { DEMO_STUDENT } from '../../data/seed.js';
import {
  ACCOUNT_STATUS,
  PERMISSIONS,
  ROLES,
  can,
  isAuthenticated
} from '../../core/auth/rbac.js';
import {
  actionButton,
  card,
  escapeHtml,
  field,
  formCard,
  pageButton
} from '../../core/utils/dom.js';

function identityField() {
  return field(
    'T.C. kimlik numarası',
    'identity',
    `type="password" inputmode="numeric" pattern="[0-9]{11}" maxlength="11" autocomplete="off"`
  );
}

function studentLoginForm() {
  return formCard(
    'login',
    identityField()
    + field('Okul e-postası', 'email', `type="email" autocomplete="off" value="${escapeHtml(DEMO_STUDENT.email)}"`),
    'Öğrenci olarak giriş yap'
  );
}

function adminLoginForm() {
  return formCard(
    'login',
    identityField()
    + field('Yönetici parolası', 'password', 'type="password" autocomplete="off"'),
    'Yönetici olarak giriş yap'
  );
}

function renderPersonalActivityCard(state) {
  const actor = state.actor;
  if (!isAuthenticated(actor) || !actor?.id) return '';

  const plans = Array.isArray(state.plans) ? state.plans : [];
  const events = Array.isArray(state.events) ? state.events : [];
  const offers = Array.isArray(state.offers) ? state.offers : [];
  const lostItems = Array.isArray(state.lostItems) ? state.lostItems : [];
  const pulse = Array.isArray(state.pulse) ? state.pulse : [];

  const ownPlans = plans.filter((p) => p.creatorId === actor.id || p.owner === true);
  const joinedPlans = plans.filter((p) => p.joined === true && p.creatorId !== actor.id);
  const joinedEvents = events.filter((e) => e.joined === true);
  const savedOffers = offers.filter((o) => o.saved === true);
  const ownLostItems = lostItems.filter((item) => item.creatorId === actor.id);
  const votedPulse = pulse.filter((item) => item.voted === true);

  const lines = [];
  ownPlans.forEach((p) => lines.push(`<li><strong>Oluşturduğum plan:</strong> ${escapeHtml(p.title)} (${escapeHtml(p.place)})</li>`));
  joinedPlans.forEach((p) => lines.push(`<li><strong>Katıldığım plan:</strong> ${escapeHtml(p.title)} (${escapeHtml(p.place)})</li>`));
  joinedEvents.forEach((e) => lines.push(`<li><strong>Katıldığım etkinlik:</strong> ${escapeHtml(e.title)}</li>`));
  savedOffers.forEach((o) => lines.push(`<li><strong>Kaydettiğim kampanya:</strong> ${escapeHtml(o.title)}</li>`));
  ownLostItems.forEach((i) => lines.push(`<li><strong>Kayıp/Bulundu ilanım:</strong> ${escapeHtml(i.title)}</li>`));
  votedPulse.forEach((v) => lines.push(`<li><strong>Doğruladığım nabız:</strong> ${escapeHtml(v.place)} — ${escapeHtml(v.note)}</li>`));

  const bodyHtml = lines.length
    ? `<ul>${lines.join('')}</ul>`
    : '<p>Henüz kişisel kaydın yok. Plan oluşturduğunda, plana/etkinliğe katıldığında veya kampanya kaydettiğinde yalnızca senin hesabında burada listelenir.</p>';

  return card(`
    <h2>Kişisel Verilerim (Sadece Bana Özel)</h2>
    <p>Hesap: ${escapeHtml(actor.email || actor.displayName)} · Toplam kişisel kayıt: ${lines.length}</p>
    ${bodyHtml}
  `);
}

export function renderAccountView(state) {
  const actor = state.actor;
  if (!isAuthenticated(actor)) {
    return `<h1>VIBE’a giriş</h1>
      <p>Kampüs içeriklerine erişmek için giriş yap.</p>
      <button type="button" class="vibe-action" data-action="login-google">Sign in with Google</button>
      <details>
        <summary>Yerel Demo Girişi (R2)</summary>
        ${studentLoginForm()}
        <div class="vibe-row">
          <button type="button" class="vibe-secondary" data-page="admin-login">Uygulama sahibi girişi</button>
          ${pageButton('business-login', 'İşletme girişi')}
        </div>
      </details>`;
  }

  const isBiz = actor.role === ROLES.BUSINESS;
  const isAdmin = actor.role === ROLES.ADMIN;
  const currentBiz = isBiz
    ? state.businesses.find((b) => b.id === actor.businessId) || null
    : null;
  const roleLabel = isBiz
    ? 'İşletme hesabı'
    : isAdmin
      ? 'Sahip hesabı'
      : 'Öğrenci hesabı';

  let rolePanel = '';
  if (can(actor, PERMISSIONS.ADMIN_APPROVE_BUSINESS) || can(actor, PERMISSIONS.ADMIN_MANAGE_PERMISSIONS)) {
    const bizCards = state.businesses.map((biz) => card(`
      <h2>${escapeHtml(biz.name)}</h2>
      <p>${escapeHtml(biz.email)} · ${escapeHtml(biz.location)}</p>
      <p>${biz.approved ? 'Onaylı işletme' : 'Onay bekliyor'}</p>
      <div>${actionButton(
        actor,
        biz.approved ? 'Yayın onayını kaldır' : 'İşletmeyi onayla',
        'approve-business',
        biz.id,
        true,
        PERMISSIONS.ADMIN_APPROVE_BUSINESS,
        biz
      )}</div>
    `)).join('');

    const studentHasClubPerm = state.studentExtraPermissions.includes(PERMISSIONS.EVENT_PUBLISH_CLUB);
    const eventPermCard = card(`
      <h2>Kulüp etkinlikleri</h2>
      <p>${escapeHtml(DEMO_STUDENT.displayName)} · Fotoğrafçılık Kulübü</p>
      ${actionButton(
        actor,
        studentHasClubPerm ? 'Etkinlik yetkisini kaldır' : 'Etkinlik yetkisi ver',
        'grant-event',
        DEMO_STUDENT.id,
        true,
        PERMISSIONS.ADMIN_MANAGE_PERMISSIONS
      )}
    `);
    rolePanel = `${bizCards}${eventPermCard}`;
  } else if (currentBiz) {
    const isActive = actor.status === ACCOUNT_STATUS.ACTIVE && currentBiz.approved;
    rolePanel = card(`
      <h2>${isActive ? 'Onaylı işletme' : 'Onay bekleniyor'}</h2>
      <p>${escapeHtml(currentBiz.email)}</p>
      ${pageButton('offers', 'Kampanyalara git')}
    `);
  } else {
    const hasEventPerm = can(actor, PERMISSIONS.EVENT_PUBLISH_CLUB);
    rolePanel = card(`
      <h2>Etkinlik yayın yetkim</h2>
      <p>${hasEventPerm ? 'Fotoğrafçılık Kulübü' : 'Yetki yok'}</p>
    `);
  }

  return `<h1>Hesabım</h1>
    <p>${escapeHtml(actor.displayName)} · ${roleLabel}</p>
    ${rolePanel}
    <section id="vibe-my-activity" aria-label="Kişisel Verilerim">${renderPersonalActivityCard(state)}</section>
    <div>${actionButton(actor, 'Çıkış yap', 'logout', '', true)}</div>`;
}

export function renderBusinessLoginView() {
  return `<h1>İşletme girişi</h1>
    ${formCard(
      'business-login',
      field('İşletme e-postası', 'email', 'type="email" autocomplete="username"')
      + field('Şifre', 'password', 'type="password" autocomplete="current-password"'),
      'Giriş yap'
    )}
    ${pageButton('business-apply', 'İşletme hesabına başvur')}`;
}

export function renderBusinessApplyView() {
  return `<h1>İşletme başvurusu</h1>
    <p>İşletme bilgilerini uygulama sahibi inceler. Bu demoda örnek bilgiler kullan.</p>
    ${formCard(
      'business-apply',
      field('İşletme adı', 'name', 'maxlength="70"')
      + field('Şube veya adres', 'location', 'maxlength="120"')
      + field('İşletme e-postası', 'email', 'type="email"')
      + field('Demo şifresi', 'password', 'type="password" minlength="8" autocomplete="new-password"'),
      'Başvuruyu gönder'
    )}`;
}

export function renderAdminLoginView() {
  return `<h1>Uygulama sahibi girişi</h1>
    ${adminLoginForm()}
    <div><button type="button" class="vibe-secondary" data-page="account">Öğrenci girişine dön</button></div>`;
}
