import type { Employee } from '../../types';
import type { UpdateEmployeePayload } from '../../api/employees';

export interface EditEmployeeFormState {
  id: number;
  employeeCode: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  role: Employee['role'];
  branchId: number | '';
  isActive: boolean;
  newPassword: string;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  payload?: UpdateEmployeePayload;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function toEditEmployeeFormState(emp: Employee): EditEmployeeFormState {
  const resolvedBranchId = emp.branchId ?? emp.branch?.id ?? '';
  return {
    id: emp.id,
    employeeCode: emp.employeeCode ?? '',
    fullName: emp.fullName ?? '',
    email: emp.email ?? '',
    mobileNumber: emp.mobileNumber ?? '',
    role: emp.role ?? 'Employee',
    branchId: resolvedBranchId && Number(resolvedBranchId) > 0 ? Number(resolvedBranchId) : '',
    isActive: Boolean(emp.isActive),
    newPassword: '',
  };
}

export function validateAndBuildEmployeeUpdatePayload(form: EditEmployeeFormState): ValidationResult {
  const fullName = (form.fullName ?? '').trim();
  const email = (form.email ?? '').trim();
  const mobileNumber = (form.mobileNumber ?? '').trim();
  const newPassword = (form.newPassword ?? '').trim();

  if (fullName.length < 2) {
    return { valid: false, error: 'Full name must be at least 2 characters.' };
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }

  if (mobileNumber.length < 10) {
    return { valid: false, error: 'Mobile number must be at least 10 digits.' };
  }

  if (newPassword.length > 0 && newPassword.length < 6) {
    return { valid: false, error: 'New password must be at least 6 characters (or leave blank to keep current password).' };
  }

  const payload: UpdateEmployeePayload = {
    fullName,
    email,
    mobileNumber,
    role: form.role,
    branchId: form.branchId !== '' && Number(form.branchId) > 0 ? Number(form.branchId) : null,
    isActive: Boolean(form.isActive),
  };

  if (newPassword.length >= 6) {
    payload.password = newPassword;
  }

  return {
    valid: true,
    payload,
  };
}
