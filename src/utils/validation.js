import { isAllowedSelfRegisterRole } from './roles.js';

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const PHONE_REGEX = /^[0-9+()\-\s]{7,20}$/;

function msg(t, key, fallback) {
  return typeof t === 'function' ? t(key) : fallback;
}

export function validateEmail(email, t = null) {
  const value = String(email || '').trim();
  if (!value) return msg(t, 'validation.emailRequired', 'Email address is required.');
  if (value.length > 150 || !EMAIL_REGEX.test(value)) {
    return msg(t, 'validation.emailInvalid', 'Please enter a valid email address.');
  }
  return '';
}

export function validateLoginForm({ email, password }, t = null) {
  const errors = {};
  const emailError = validateEmail(email, t);
  if (emailError) errors.email = emailError;

  if (!password) {
    errors.password = msg(t, 'validation.passwordRequired', 'Password is required.');
  } else if (password.length < 6) {
    errors.password = msg(t, 'validation.passwordMin6', 'Password must be at least 6 characters.');
  }

  return errors;
}

export function validateRegistrationForm(
  { fullName, email, phone, role, password, confirmPassword },
  t = null
) {
  const errors = {};
  const trimmedName = String(fullName || '').trim();
  const trimmedPhone = String(phone || '').trim();
  const digitsOnly = trimmedPhone.replace(/\D/g, '');

  if (!trimmedName) {
    errors.fullName = msg(t, 'validation.fullNameRequired', 'Full name is required.');
  } else if (trimmedName.length < 2 || trimmedName.length > 100) {
    errors.fullName = msg(
      t,
      'validation.fullNameLength',
      'Full name must be between 2 and 100 characters.'
    );
  }

  const emailError = validateEmail(email, t);
  if (emailError) errors.email = emailError;

  if (!trimmedPhone) {
    errors.phone = msg(t, 'validation.phoneRequired', 'Phone number is required.');
  } else if (!PHONE_REGEX.test(trimmedPhone) || digitsOnly.length < 7 || digitsOnly.length > 15) {
    errors.phone = msg(
      t,
      'validation.phoneInvalid',
      'Enter a valid phone number (7 to 15 digits).'
    );
  }

  if (!isAllowedSelfRegisterRole(role)) {
    errors.role = msg(
      t,
      'validation.roleInvalid',
      'Please select a valid role (Farmer, Distributor, or Retailer).'
    );
  }

  if (!password) {
    errors.password = msg(t, 'validation.passwordRequired', 'Password is required.');
  } else if (password.length < 8) {
    errors.password = msg(
      t,
      'validation.passwordMin8',
      'Password must be at least 8 characters long.'
    );
  } else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = msg(
      t,
      'validation.passwordComplexity',
      'Password must include at least one letter and one number.'
    );
  }

  if (!confirmPassword) {
    errors.confirmPassword = msg(
      t,
      'validation.confirmPasswordRequired',
      'Please confirm your password.'
    );
  } else if (password !== confirmPassword) {
    errors.confirmPassword = msg(t, 'validation.passwordsMismatch', 'Passwords do not match.');
  }

  return errors;
}
