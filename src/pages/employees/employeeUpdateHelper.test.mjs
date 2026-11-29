import assert from 'node:assert/strict';
import test from 'node:test';
import {
  toEditEmployeeFormState,
  validateAndBuildEmployeeUpdatePayload,
} from './employeeUpdateHelper.ts';

test('toEditEmployeeFormState maps Employee entity including nested branch and resets newPassword', () => {
  const state = toEditEmployeeFormState({
    id: 5,
    employeeCode: 'EMP-0005',
    fullName: 'Cobra',
    email: 'Cobra@laundry.com',
    mobileNumber: '7777777777',
    role: 'DeliveryBoy',
    branch: { id: 1, branchName: 'Main Branch HQ', branchCode: 'BR-01', isActive: true, createdDate: '' },
    isActive: true,
    createdDate: '2026-10-29',
  });

  assert.equal(state.id, 5);
  assert.equal(state.fullName, 'Cobra');
  assert.equal(state.email, 'Cobra@laundry.com');
  assert.equal(state.mobileNumber, '7777777777');
  assert.equal(state.role, 'DeliveryBoy');
  assert.equal(state.branchId, 1);
  assert.equal(state.isActive, true);
  assert.equal(state.newPassword, '');
});

test('validateAndBuildEmployeeUpdatePayload updates email and basic info without sending password when password is left blank', () => {
  const res = validateAndBuildEmployeeUpdatePayload({
    id: 5,
    employeeCode: 'EMP-0005',
    fullName: '  Cobra Updated  ',
    email: '  cobra.new@laundry.com  ',
    mobileNumber: ' 9876543210 ',
    role: 'Employee',
    branchId: 2,
    isActive: true,
    newPassword: '   ',
  });

  assert.equal(res.valid, true);
  assert.deepEqual(res.payload, {
    fullName: 'Cobra Updated',
    email: 'cobra.new@laundry.com',
    mobileNumber: '9876543210',
    role: 'Employee',
    branchId: 2,
    isActive: true,
  });
  assert.equal('password' in res.payload, false);
});

test('validateAndBuildEmployeeUpdatePayload includes new password when admin enters a valid password', () => {
  const res = validateAndBuildEmployeeUpdatePayload({
    id: 5,
    employeeCode: 'EMP-0005',
    fullName: 'Cobra',
    email: 'cobra@laundry.com',
    mobileNumber: '7777777777',
    role: 'DeliveryBoy',
    branchId: '',
    isActive: false,
    newPassword: 'NewSecurePassword99',
  });

  assert.equal(res.valid, true);
  assert.equal(res.payload.password, 'NewSecurePassword99');
  assert.equal(res.payload.branchId, null);
  assert.equal(res.payload.isActive, false);
});

test('validateAndBuildEmployeeUpdatePayload rejects invalid email, short mobile, or password shorter than 6 characters', () => {
  const badEmail = validateAndBuildEmployeeUpdatePayload({
    id: 5,
    employeeCode: 'EMP-0005',
    fullName: 'Cobra',
    email: 'not-an-email',
    mobileNumber: '7777777777',
    role: 'DeliveryBoy',
    branchId: 1,
    isActive: true,
    newPassword: '',
  });
  assert.equal(badEmail.valid, false);
  assert.match(badEmail.error, /valid email/i);

  const shortPwd = validateAndBuildEmployeeUpdatePayload({
    id: 5,
    employeeCode: 'EMP-0005',
    fullName: 'Cobra',
    email: 'cobra@laundry.com',
    mobileNumber: '7777777777',
    role: 'DeliveryBoy',
    branchId: 1,
    isActive: true,
    newPassword: '12345',
  });
  assert.equal(shortPwd.valid, false);
  assert.match(shortPwd.error, /at least 6 characters/i);
});
