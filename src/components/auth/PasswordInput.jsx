import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { EyeIcon, EyeOffIcon } from '../Icons';
import './FormField.css';

export function PasswordInput({
  id,
  label,
  value,
  onChange,
  placeholder = '••••••••',
  autoComplete = 'current-password',
  error = '',
  hint = '',
  disabled = false,
}) {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  const describedBy = [error ? errorId : null, hint ? hintId : null]
    .filter(Boolean)
    .join(' ') || undefined;

  return (
    <div className="ot-field">
      <label htmlFor={id} className="ot-field__label">
        {label}
      </label>
      <div className={`ot-field__input-wrap ${error ? 'has-error' : ''}`}>
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className="ot-field__input ot-field__input--password"
        />
        <button
          type="button"
          className="ot-field__eye-btn"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? t('auth.hidePassword') : t('auth.showPassword')}
          aria-pressed={visible}
          disabled={disabled}
        >
          {visible ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      {hint && !error && (
        <span id={hintId} className="ot-field__hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="ot-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
