import { DEMO_ADMIN, DEMO_STUDENT } from '../../data/seed.js';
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

function identityField(identityValue) {
  return field(
    'T.C. kimlik numarası',
    'identity',
    `type="password" inputmode="numeric" pattern="[0-9]{11}" maxlength="11" autocomplete="off" value="${escapeHtml(identityValue)}"`
  );
}

function studentLoginForm() {
  return formCard(
    'login',
    identityField(DEMO_STUDENT.identity)
    + field('Okul e-postası', 'email', `type="email" autocomplete="off" value="${escapeHtml(DEMO_STUDENT.email)}"`),
    'Öğrenci olarak giriş yap'
  );
}

function adminLoginForm() {
  return formCard(
    'login',
    identityField(DEMO_ADMIN.identity)
    + field('Yönetici parolası', 'password', 'type="password" autocomplete="off"')
    + `<p class="vibe-meta">Demo parolası <strong>${escapeHtml(DEMO_ADMIN.password)}</strong></p>`,
    'Yönetici olarak giriş yap'
  );
}

export function renderAccountView(state) {
  const actor = state.actor;
  if (!isAuthenticated(actor)) {
    return `<h1>VIBE’a giriş</h1>
      <p>Misafir olarak içeriklere göz atabilirsin. Katılmak ve paylaşmak için öğrenci girişi yap.</p>
      <p class="vibe-meta">Demo hesabı için örnek bilgileri kullan.</p>
      ${studentLoginForm()}
      <div class="vibe-row">
        <button type="button" class="vibe-secondary" data-page="home">Misafir olarak devam et</button>
        <button type="button" class="vibe-secondary" data-page="admin-login">Uygulama sahibi girişi</button>
        ${pageButton('business-login', 'İşletme girişi')}
      </div>`;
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
    <p>Demo: kafe@kampus.example · KafeDemo!26</p>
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
