import React from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../Button';

export function PaginationBar({ page, totalPages, totalItems, onPageChange }) {
  const { t, formatNumber } = useLanguage();
  if (totalItems === 0 || totalPages <= 1) return null;

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        paddingTop: '1rem',
        marginTop: '1rem',
        borderTop: '1px solid var(--color-border)',
        fontSize: '0.84rem',
        color: 'var(--color-text-secondary)',
      }}
    >
      <span>
        {t('common.pageOf', {
          page: formatNumber(page),
          totalPages: formatNumber(totalPages),
          totalItems: formatNumber(totalItems),
        })}
      </span>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          {t('common.previous')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          {t('common.next')}
        </Button>
      </div>
    </div>
  );
}
