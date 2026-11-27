import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import './StatusBadge.css';

export function StatusBadge({ status }) {
  const { tEnum } = useLanguage();
  const normalized = String(status || 'Pending').toLowerCase();
  return (
    <span className={`ot-status-badge ot-status-badge--${normalized}`}>
      {tEnum('status', status || 'Pending')}
    </span>
  );
}
