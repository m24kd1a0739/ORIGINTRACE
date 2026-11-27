import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { mapAuthError } from '../services/authService';
import { AuthLayout } from '../components/auth/AuthLayout';
import { PasswordInput } from '../components/auth/PasswordInput';
import { FirebaseConfigNotice } from '../components/auth/FirebaseConfigNotice';
import { Button } from '../components/Button';
import { ArrowRightIcon } from '../components/Icons';
import { validateEmail, validateLoginForm } from '../utils/validation';
import { getDashboardPathForRole } from '../utils/roles';
import '../components/auth/FormField.css';

export function LoginPage() {
  const navigate = useNavigate();
  const { login, resetPassword, isFirebaseConfigured } = useAuth();
  const { t } = useLanguage();

  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleFieldChange = (field, value) => {
    if (field === 'email') setEmail(value);
    if (field === 'password') setPassword(value);
    setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    setSubmitError('');
    setResetSuccess('');
  };

  const handleLoginSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');

    const errors = validateLoginForm({ email, password }, t);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const { profile } = await login({ email, password });
      navigate(getDashboardPathForRole(profile.role), { replace: true });
    } catch (err) {
      setSubmitError(err?.code ? mapAuthError(err, t) : err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setResetSuccess('');

    const emailError = validateEmail(email, t);
    if (emailError) {
      setFieldErrors({ email: emailError });
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(email);
      setResetSuccess(t('auth.resetSuccess', { email: email.trim() }));
    } catch (err) {
      setSubmitError(err?.code ? mapAuthError(err, t) : err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const switchToForgot = () => {
    setMode('forgot');
    setFieldErrors({});
    setSubmitError('');
    setResetSuccess('');
  };

  const switchToLogin = () => {
    setMode('login');
    setFieldErrors({});
    setSubmitError('');
    setResetSuccess('');
  };

  return (
    <AuthLayout
      badge={mode === 'login' ? t('auth.loginBadge') : t('auth.resetBadge')}
      title={mode === 'login' ? t('auth.loginTitle') : t('auth.resetTitle')}
      subtitle={mode === 'login' ? t('auth.loginSubtitle') : t('auth.resetSubtitle')}
    >
      <div className="ot-auth-form">
        <FirebaseConfigNotice />

        {submitError && (
          <div className="ot-alert ot-alert--error" role="alert">
            {submitError}
          </div>
        )}

        {resetSuccess && (
          <div className="ot-alert ot-alert--success" role="status">
            {resetSuccess}
          </div>
        )}

        {mode === 'login' ? (
          <form className="ot-auth-form" onSubmit={handleLoginSubmit} noValidate>
            <div className="ot-field">
              <label htmlFor="login-email" className="ot-field__label">
                {t('auth.emailLabel')}
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                placeholder="name@origintrace.org"
                autoComplete="email"
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                className={`ot-field__input ${fieldErrors.email ? 'has-error' : ''}`}
              />
              {fieldErrors.email && (
                <span id="login-email-error" className="ot-field__error" role="alert">
                  {fieldErrors.email}
                </span>
              )}
            </div>

            <PasswordInput
              id="login-password"
              label={t('auth.passwordLabel')}
              value={password}
              onChange={(e) => handleFieldChange('password', e.target.value)}
              autoComplete="current-password"
              disabled={submitting}
              error={fieldErrors.password}
            />

            <div className="ot-field__label-row">
              <span className="ot-field__hint">{t('auth.roleHint')}</span>
              <button type="button" className="ot-auth-link-btn" onClick={switchToForgot}>
                {t('auth.forgotPassword')}
              </button>
            </div>

            <Button
              type="submit"
              variant="emerald"
              size="lg"
              className="ot-btn--full"
              disabled={submitting || !isFirebaseConfigured}
              iconRight={<ArrowRightIcon />}
            >
              {submitting ? t('auth.signingInBtn') : t('auth.signInBtn')}
            </Button>
          </form>
        ) : (
          <form className="ot-auth-form" onSubmit={handleResetSubmit} noValidate>
            <div className="ot-field">
              <label htmlFor="reset-email" className="ot-field__label">
                {t('auth.registeredEmailLabel')}
              </label>
              <input
                id="reset-email"
                type="email"
                value={email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                placeholder="name@origintrace.org"
                autoComplete="email"
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'reset-email-error' : undefined}
                className={`ot-field__input ${fieldErrors.email ? 'has-error' : ''}`}
              />
              {fieldErrors.email && (
                <span id="reset-email-error" className="ot-field__error" role="alert">
                  {fieldErrors.email}
                </span>
              )}
            </div>

            <Button
              type="submit"
              variant="emerald"
              size="lg"
              className="ot-btn--full"
              disabled={submitting || !isFirebaseConfigured}
            >
              {submitting ? t('auth.sendingResetBtn') : t('auth.sendResetBtn')}
            </Button>

            <button type="button" className="ot-auth-link-btn" onClick={switchToLogin}>
              ← {t('auth.backToSignIn')}
            </button>
          </form>
        )}
      </div>

      <div className="ot-auth-card__footer">
        {t('auth.newToPlatform')} <Link to="/register">{t('auth.createAccountLink')}</Link>
      </div>
    </AuthLayout>
  );
}
