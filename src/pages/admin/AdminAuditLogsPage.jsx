import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { ActivityIcon, SearchIcon } from '../../components/Icons';
import { PaginationBar } from '../../components/admin/PaginationBar';
import { paginateItems } from '../../utils/adminAnalytics';
import '../farmer/FarmerPages.css';
import './AdminPages.css';

export function AdminAuditLogsPage() {
  const { t, tEnum, formatDate } = useLanguage();
  const { auditLogs, loading, error } = useOutletContext();
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('All');
  const [page, setPage] = useState(1);

  const actionTypes = useMemo(() => {
    const set = new Set(auditLogs.map((l) => l.action).filter(Boolean));
    return Array.from(set).sort();
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return auditLogs.filter((log) => {
      const matchesQ =
        !q ||
        String(log.action || '').toLowerCase().includes(q) ||
        String(log.targetType || '').toLowerCase().includes(q) ||
        String(log.targetId || '').toLowerCase().includes(q) ||
        String(log.adminName || '').toLowerCase().includes(q) ||
        String(log.reason || '').toLowerCase().includes(q) ||
        String(log.details || '').toLowerCase().includes(q);
      const matchesAction = actionFilter === 'All' || log.action === actionFilter;
      return matchesQ && matchesAction;
    });
  }, [auditLogs, searchTerm, actionFilter]);

  const pagedLogs = useMemo(() => paginateItems(filteredLogs, page, 12), [filteredLogs, page]);

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('admin.auditEyebrow')}</span>
          <h1 className="ot-f-page__title">{t('admin.auditTitle')}</h1>
          <p className="ot-f-page__sub">{t('admin.auditSub')}</p>
        </div>
      </div>

      {error && (
        <div className="ot-alert ot-alert--error" role="alert">
          {error}
        </div>
      )}

      <section className="ot-f-card">
        <div className="ot-admin-toolbar" style={{ gridTemplateColumns: '1.6fr 1fr' }}>
          <div className="ot-f-search">
            <SearchIcon />
            <input
              type="search"
              placeholder={t('common.search')}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            aria-label={t('admin.allActionTypes')}
            className="ot-f-select"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="All">{t('admin.allActionTypes')}</option>
            {actionTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="ot-f-empty">{t('common.loading')}</div>
        ) : filteredLogs.length === 0 ? (
          <div className="ot-f-empty">
            <ActivityIcon className="ot-f-empty__icon" />
            <h3>{t('admin.noAuditEntries')}</h3>
            <p>{t('admin.auditSub')}</p>
          </div>
        ) : (
          <>
            <div className="ot-f-table-wrap" style={{ display: 'block' }}>
              <table className="ot-f-table">
                <thead>
                  <tr>
                    <th>{t('farmer.colCreatedDate')}</th>
                    <th>{t('common.actions')}</th>
                    <th>{tEnum('roles', 'Admin')}</th>
                    <th>{t('farmer.colBatchId')}</th>
                    <th>{t('farmer.notesLabel')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedLogs.items.map((log) => (
                    <tr key={log.logId || log.id}>
                      <td>{formatDate(log.createdAt, true)}</td>
                      <td>
                        <span className="ot-f-batch-code">{log.action || 'Action Recorded'}</span>
                      </td>
                      <td>
                        <strong>{log.adminName || 'Administrator'}</strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)' }}>
                          {log.adminUid ? `${String(log.adminUid).slice(0, 12)}…` : 'Unavailable'}
                        </div>
                      </td>
                      <td>
                        <strong style={{ textTransform: 'capitalize' }}>
                          {log.targetType || 'record'}
                        </strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)' }}>
                          {log.targetId || 'Unavailable'}
                        </div>
                      </td>
                      <td style={{ fontSize: '0.84rem', maxWidth: '340px' }}>
                        {log.reason && (
                          <div style={{ fontWeight: 600, color: 'var(--color-forest-900)' }}>
                            {log.reason}
                          </div>
                        )}
                        <div style={{ color: 'var(--color-text-secondary)' }}>
                          {log.details || (log.reason ? '' : 'No additional notes')}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={pagedLogs.page}
              totalPages={pagedLogs.totalPages}
              totalItems={pagedLogs.totalItems}
              onPageChange={setPage}
            />
          </>
        )}
      </section>
    </div>
  );
}
