import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import './FormField.css';

export function FirebaseConfigNotice() {
  const { isFirebaseConfigured, missingFirebaseEnvVars } = useAuth();
  const { t } = useLanguage();

  if (isFirebaseConfigured) {
    return null;
  }

  return (
    <div className="ot-alert ot-alert--warning" role="status">
      <strong>{t('auth.configNoticeTitle')}</strong>{' '}
      {t('auth.configNoticeBody', { vars: missingFirebaseEnvVars.join(', ') })}
    </div>
  );
}
