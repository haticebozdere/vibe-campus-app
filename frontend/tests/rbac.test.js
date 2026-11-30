import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCOUNT_STATUS,
  PERMISSIONS,
  ROLES,
  can,
  createGuestActor,
  getEffectivePermissions,
  isAuthenticated
} from '../src/core/auth/rbac.js';

test('guest actor has zero permissions and isAuthenticated returns false', () => {
  const guest = createGuestActor();
  assert.equal(isAuthenticated(guest), false);
  assert.deepEqual(getEffectivePermissions(guest), []);
  assert.equal(can(guest, PERMISSIONS.PLAN_CREATE), false);
  assert.equal(can(guest, PERMISSIONS.PLAN_JOIN), false);
});

test('student permissions enforce creatorId ownership and dynamic club permission', () => {
  const student = {
    id: 'usr_student_demo',
    role: ROLES.STUDENT,
    status: ACCOUNT_STATUS.ACTIVE,
    displayName: 'Deniz Yılmaz',
    permissions: []
  };

  assert.equal(can(student, PERMISSIONS.PLAN_CREATE), true);
  assert.equal(can(student, PERMISSIONS.OFFER_SAVE), true);
  assert.equal(can(student, PERMISSIONS.EVENT_PUBLISH_CLUB), false);
  assert.equal(can(student, PERMISSIONS.ADMIN_APPROVE_BUSINESS), false);

  const ownPlan = { id: 'p1', creatorId: 'usr_student_demo' };
  const otherPlan = { id: 'p2', creatorId: 'usr_other' };
  assert.equal(can(student, PERMISSIONS.PLAN_EDIT_OWN, ownPlan), true);
  assert.equal(can(student, PERMISSIONS.PLAN_DELETE_OWN, ownPlan), true);
  assert.equal(can(student, PERMISSIONS.PLAN_EDIT_OWN, otherPlan), false);
  assert.equal(can(student, PERMISSIONS.PLAN_DELETE_OWN, otherPlan), false);

  const clubStudent = { ...student, permissions: [PERMISSIONS.EVENT_PUBLISH_CLUB] };
  assert.equal(can(clubStudent, PERMISSIONS.EVENT_PUBLISH_CLUB), true);
});

test('business permissions depend on account status and businessId ownership', () => {
  const pendingBiz = {
    id: 'usr_business_2',
    role: ROLES.BUSINESS,
    status: ACCOUNT_STATUS.PENDING_APPROVAL,
    businessId: 'biz_2',
    permissions: []
  };
  assert.deepEqual(getEffectivePermissions(pendingBiz), []);
  assert.equal(can(pendingBiz, PERMISSIONS.OFFER_CREATE), false);
  assert.equal(can(pendingBiz, PERMISSIONS.OFFER_EDIT_OWN, { businessId: 'biz_2' }), false);

  const activeBiz = { ...pendingBiz, status: ACCOUNT_STATUS.ACTIVE };
  assert.equal(can(activeBiz, PERMISSIONS.OFFER_CREATE), true);
  assert.equal(can(activeBiz, PERMISSIONS.OFFER_EDIT_OWN, { businessId: 'biz_2' }), true);
  assert.equal(can(activeBiz, PERMISSIONS.OFFER_EDIT_OWN, { businessId: 'biz_1' }), false);
  assert.equal(can(activeBiz, PERMISSIONS.PLAN_CREATE), false);
});

test('suspended users lose all permissions regardless of role', () => {
  const suspendedAdmin = {
    id: 'usr_admin_demo',
    role: ROLES.ADMIN,
    status: ACCOUNT_STATUS.SUSPENDED,
    permissions: [PERMISSIONS.ADMIN_APPROVE_BUSINESS]
  };
  assert.deepEqual(getEffectivePermissions(suspendedAdmin), []);
  assert.equal(can(suspendedAdmin, PERMISSIONS.ADMIN_APPROVE_BUSINESS), false);
});

test('admin has management permissions but cannot edit/delete student-owned plans', () => {
  const admin = {
    id: 'usr_admin_demo',
    role: ROLES.ADMIN,
    status: ACCOUNT_STATUS.ACTIVE,
    permissions: []
  };
  assert.equal(can(admin, PERMISSIONS.ADMIN_APPROVE_BUSINESS), true);
  assert.equal(can(admin, PERMISSIONS.ADMIN_MANAGE_PERMISSIONS), true);
  assert.equal(can(admin, PERMISSIONS.PLAN_EDIT_OWN, { creatorId: 'usr_student_demo' }), false);
  assert.equal(can(admin, PERMISSIONS.OFFER_CREATE), false);
});
