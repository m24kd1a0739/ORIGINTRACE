import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { mapAuthError } from '../services/authService';
import { AuthLayout } from '../components/auth/AuthLayout';
import { PasswordInput } from '../components/auth/PasswordInput';
import { FirebaseConfigNotice } from '../components/auth/FirebaseConfigNotice';
import { Button } from '../components/Button';
import { ArrowRightIcon, SproutIcon, StoreIcon, TruckIcon } from '../components/Icons';
import { ROLES, SELF_REGISTER_ROLES, getDashboardPathForRole } from '../utils/roles';
import { validateRegistrationForm } from '../utils/validation';
import '../components/auth/FormField.css';

function RoleIcon({ role }) {
  switch (role) {
    case ROLES.FARMER:
      return <SproutIcon />;
    case ROLES.DISTRIBUTOR:
      return <TruckIcon />;
    case ROLES.RETAILER:
      return <StoreIcon />;
    default:
      return <SproutIcon />;
  }
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { register, isFirebaseConfigured } = useAuth();
  const { t, tEnum, language } = useLanguage();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: ROLES.FARMER,
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    setSubmitError('');
    setSubmitSuccess('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    const errors = validateRegistrationForm(formData, t);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const { profile } = await register({ ...formData, preferredLanguage: language });
      setSubmitSuccess(`${t('farmer.welcome', { name: profile.fullName })}`);
      setTimeout(() => {
        navigate(getDashboardPathForRole(profile.role), { replace: true });
      }, 350);
    } catch (err) {
      setSubmitError(err?.code ? mapAuthError(err, t) : err.message);
      setSubmitting(false);
    }
  };

  const roleDescKey = (roleVal) => {
    if (roleVal === ROLES.DISTRIBUTOR) return 'auth.roleDistributorDesc';
    if (roleVal === ROLES.RETAILER) return 'auth.roleRetailerDesc';
    return 'auth.roleFarmerDesc';
  };

  return (
    <AuthLayout
      badge={t('auth.registerBadge')}
      title={t('auth.registerTitle')}
      subtitle={t('auth.registerSubtitle')}
    >
      <div className="ot-auth-form">
        <FirebaseConfigNotice />

        {submitSuccess && (
          <div className="ot-alert ot-alert--success" role="status">
            {submitSuccess}
          </div>
        )}

        {submitError && (
          <div className="ot-alert ot-alert--error" role="alert">
            {submitError}
          </div>
        )}

        <form className="ot-auth-form" onSubmit={handleSubmit} noValidate>
          <fieldset className="ot-role-fieldset">
            <legend>{t('auth.roleLegend')}</legend>
            <div className="ot-role-grid">
              {SELF_REGISTER_ROLES.map((item) => {
                const selected = formData.role === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    disabled={submitting}
                    aria-pressed={selected}
                    className={`ot-role-option ${selected ? 'is-selected' : ''}`}
                    onClick={() => updateField('role', item.value)}
                  >
                    <span className="ot-role-option__head">
                      <RoleIcon role={item.value} />
                      <span>{tEnum('roles', item.value)}</span>
                    </span>
                    <span className="ot-role-option__desc">{t(roleDescKey(item.value))}</span>
                  </button>
                );
              })}
            </div>
            {fieldErrors.role && (
              <span className="ot-field__error" role="alert">
                {fieldErrors.role}
              </span>
            )}
          </fieldset>

          <div className="ot-field">
            <label htmlFor="reg-fullname" className="ot-field__label">
              {t('auth.fullNameLabel')}
            </label>
            <input
              id="reg-fullname"
              type="text"
              value={formData.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              placeholder="Aarav Reddy"
              autoComplete="name"
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.fullName)}
              aria-describedby={fieldErrors.fullName ? 'reg-fullname-error' : undefined}
              className={`ot-field__input ${fieldErrors.fullName ? 'has-error' : ''}`}
            />
            {fieldErrors.fullName && (
              <span id="reg-fullname-error" className="ot-field__error" role="alert">
                {fieldErrors.fullName}
              </span>
            )}
          </div>

          <div className="ot-field">
            <label htmlFor="reg-email" className="ot-field__label">
              {t('auth.emailLabel')}
            </label>
            <input
              id="reg-email"
              type="email"
              value={formData.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="name@origintrace.org"
              autoComplete="email"
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'reg-email-error' : undefined}
              className={`ot-field__input ${fieldErrors.email ? 'has-error' : ''}`}
            />
            {fieldErrors.email && (
              <span id="reg-email-error" className="ot-field__error" role="alert">
                {fieldErrors.email}
              </span>
            )}
          </div>

          <div className="ot-field">
            <label htmlFor="reg-phone" className="ot-field__label">
              {t('auth.phoneLabel')}
            </label>
            <input
              id="reg-phone"
              type="tel"
              value={formData.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="+91 98765 43210"
              autoComplete="tel"
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={fieldErrors.phone ? 'reg-phone-error' : undefined}
              className={`ot-field__input ${fieldErrors.phone ? 'has-error' : ''}`}
            />
            {fieldErrors.phone && (
              <span id="reg-phone-error" className="ot-field__error" role="alert">
                {fieldErrors.phone}
              </span>
            )}
          </div>

          <PasswordInput
            id="reg-password"
            label={t('auth.passwordLabel')}
            value={formData.password}
            onChange={(e) => updateField('password', e.target.value)}
            autoComplete="new-password"
            disabled={submitting}
            hint={t('auth.passwordHint')}
            error={fieldErrors.password}
          />

          <PasswordInput
            id="reg-confirm-password"
            label={t('auth.confirmPasswordLabel')}
            value={formData.confirmPassword}
            onChange={(e) => updateField('confirmPassword', e.target.value)}
            autoComplete="new-password"
            disabled={submitting}
            error={fieldErrors.confirmPassword}
          />

          <Button
            type="submit"
            variant="emerald"
            size="lg"
            className="ot-btn--full"
            disabled={submitting || !isFirebaseConfigured}
            iconRight={<ArrowRightIcon />}
          >
            {submitting
              ? t('auth.creatingAccountBtn')
              : t('auth.registerBtn', { role: tEnum('roles', formData.role) })}
          </Button>
        </form>
      </div>

      <div className="ot-auth-card__footer">
        {t('auth.alreadyRegistered')} <Link to="/login">{t('auth.signInDashboardLink')}</Link>
      </div>
    </AuthLayout>
  );
}
