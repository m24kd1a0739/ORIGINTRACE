import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { PaginationBar } from '../../components/admin/PaginationBar';
import { CloseIcon, SearchIcon } from '../../components/Icons';
import {
  getUserActivityForAdmin,
  updateUserAccountStatus,
} from '../../services/adminService';
import { paginateItems } from '../../utils/adminAnalytics';
import { mapFirestoreError } from '../../services/farmerService';
import '../farmer/FarmerPages.css';
import './AdminPages.css';

export function AdminUsersPage() {
  const { currentUser } = useAuth();
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  const { users, loading, error, displayName } = useOutletContext();

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [selectedUser, setSelectedUser] = useState(null);
  const [userActivity, setUserActivity] = useState({ batches: [], events: [] });
  const [loadingActivity, setLoadingActivity] = useState(false);

  const [statusReason, setStatusReason] = useState('');
  const [updatingUid, setUpdatingUid] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      const acctStatus = u.accountStatus || 'Active';
      const matchesRole = roleFilter === 'All' || u.role === roleFilter;
      const matchesStatus = statusFilter === 'All' || acctStatus === statusFilter;
      const matchesQ =
        !q ||
        String(u.fullName || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.uid || '').toLowerCase().includes(q);
      return matchesRole && matchesStatus && matchesQ;
    });
  }, [users, searchTerm, roleFilter, statusFilter]);

  const paged = useMemo(() => paginateItems(filteredUsers, page, 10), [filteredUsers, page]);

  const handleInspectUser = async (user) => {
    setSelectedUser(user);
    setActionError('');
    setActionSuccess('');
    setStatusReason('');
    setLoadingActivity(true);
    try {
      const activity = await getUserActivityForAdmin(user.uid);
      setUserActivity(activity);
    } catch {
      setUserActivity({ batches: [], events: [] });
    } finally {
      setLoadingActivity(false);
    }
  };

  const handleToggleAccountStatus = async (targetUser) => {
    const currentStatus = targetUser.accountStatus || 'Active';
    const nextStatus = currentStatus === 'Active' ? 'Deactivated' : 'Active';

    setActionError('');
    setActionSuccess('');
    setUpdatingUid(targetUser.uid);

    try {
      await updateUserAccountStatus({
        targetUser,
        nextStatus,
        reason:
          statusReason.trim() ||
          `Administrator changed account status from ${currentStatus} to ${nextStatus}.`,
        adminUid: currentUser.uid,
        adminName: displayName,
      });
      setActionSuccess(
        `${targetUser.fullName}: ${tEnum('accountStatus', nextStatus)}`
      );
      if (selectedUser?.uid === targetUser.uid) {
        setSelectedUser({ ...targetUser, accountStatus: nextStatus });
      }
      setStatusReason('');
    } catch (err) {
      setActionError(err?.message || mapFirestoreError?.(err, t) || t('errors.unexpectedAuth'));
    } finally {
      setUpdatingUid('');
    }
  };

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('admin.usersEyebrow')}</span>
          <h1 className="ot-f-page__title">{t('admin.usersTitle')}</h1>
          <p className="ot-f-page__sub">{t('admin.usersSub')}</p>
        </div>
      </div>

      {error && (
        <div className="ot-alert ot-alert--error" role="alert">
          {error}
        </div>
      )}
      {actionError && (
        <div className="ot-alert ot-alert--error" role="alert">
          {actionError}
        </div>
      )}
      {actionSuccess && (
        <div className="ot-alert ot-alert--success" role="status">
          {actionSuccess}
        </div>
      )}

      <div className="ot-f-card">
        <div className="ot-f-toolbar">
          <div className="ot-f-search">
            <SearchIcon />
            <input
              type="search"
              placeholder={t('admin.usersSearchPlaceholder')}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            aria-label={t('admin.allRoles')}
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="ot-f-select"
          >
            <option value="All">{t('admin.allRoles')}</option>
            <option value="Farmer">{tEnum('roles', 'Farmer')}</option>
            <option value="Distributor">{tEnum('roles', 'Distributor')}</option>
            <option value="Retailer">{tEnum('roles', 'Retailer')}</option>
            <option value="Admin">{tEnum('roles', 'Admin')}</option>
          </select>

          <select
            aria-label={t('admin.allAccountStatuses')}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="ot-f-select"
          >
            <option value="All">{t('admin.allAccountStatuses')}</option>
            <option value="Active">{tEnum('accountStatus', 'Active')}</option>
            <option value="Deactivated">{tEnum('accountStatus', 'Deactivated')}</option>
          </select>
        </div>

        {loading ? (
          <div className="ot-f-empty">{t('common.loading')}</div>
        ) : paged.items.length === 0 ? (
          <div className="ot-f-empty">
            <h3>{t('admin.usersTitle')} (0)</h3>
            <p>{t('farmer.noMatchingDesc')}</p>
          </div>
        ) : (
          <>
            <div className="ot-f-table-wrap" style={{ display: 'block' }}>
              <table className="ot-f-table">
                <thead>
                  <tr>
                    <th>{t('auth.fullNameLabel')}</th>
                    <th>{t('auth.emailLabel')}</th>
                    <th>{t('auth.roleLegend')}</th>
                    <th>{t('farmer.colCreatedDate')}</th>
                    <th>{t('farmer.colStatus')}</th>
                    <th>{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.items.map((u) => {
                    const acctStatus = u.accountStatus || 'Active';
                    const isSelf = u.uid === currentUser?.uid;
                    return (
                      <tr key={u.uid}>
                        <td>
                          <strong>{u.fullName}</strong>
                          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)' }}>
                            {u.uid.slice(0, 12)}…
                          </div>
                        </td>
                        <td>{u.email}</td>
                        <td>
                          <span className="ot-res-pill">{tEnum('roles', u.role)}</span>
                        </td>
                        <td>{formatDate(u.createdAt)}</td>
                        <td>
                          <span
                            className={`ot-risk-pill ${
                              acctStatus === 'Active' ? 'is-low' : 'is-critical'
                            }`}
                          >
                            {tEnum('accountStatus', acctStatus)}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleInspectUser(u)}
                            >
                              {t('admin.detailsActivityBtn')}
                            </Button>
                            {!isSelf && (
                              <Button
                                variant={acctStatus === 'Active' ? 'ghost' : 'emerald'}
                                size="sm"
                                disabled={updatingUid === u.uid}
                                onClick={() => handleToggleAccountStatus(u)}
                              >
                                {updatingUid === u.uid
                                  ? t('common.loading')
                                  : acctStatus === 'Active'
                                    ? t('admin.deactivateBtn')
                                    : t('admin.activateBtn')}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <PaginationBar
              page={paged.page}
              totalPages={paged.totalPages}
              totalItems={paged.totalItems}
              onPageChange={setPage}
            />
          </>
        )}
      </div>

      {/* User Details & Activity Inspector */}
      {selectedUser && (
        <section className="ot-f-card" aria-label="Selected user activity">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '1rem',
              marginBottom: '1rem',
            }}
          >
            <div>
              <span className="ot-f-page__eyebrow">{t('admin.usersEyebrow')}</span>
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.35rem', color: 'var(--color-forest-900)' }}>
                {selectedUser.fullName} ({tEnum('roles', selectedUser.role)})
              </h2>
              <p style={{ fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                {selectedUser.email} • {t('auth.phoneLabel')}:{' '}
                {selectedUser.phone || t('common.notProvided')} • {t('farmer.colStatus')}:{' '}
                <strong>{tEnum('accountStatus', selectedUser.accountStatus || 'Active')}</strong>
              </p>
            </div>
            <button
              type="button"
              className="ot-inv-dialog__close"
              onClick={() => setSelectedUser(null)}
              aria-label={t('common.close')}
            >
              <CloseIcon />
            </button>
          </div>

          {selectedUser.uid !== currentUser?.uid && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '0.65rem',
                alignItems: 'center',
                padding: '0.9rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-surface-soft)',
                border: '1px solid var(--color-border)',
                marginBottom: '1.15rem',
              }}
            >
              <input
                type="text"
                placeholder="Optional reason for activating/deactivating this account..."
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                className="ot-field__input"
                style={{ flex: '1 1 260px' }}
              />
              <Button
                variant={
                  (selectedUser.accountStatus || 'Active') === 'Active' ? 'primary' : 'emerald'
                }
                size="md"
                disabled={updatingUid === selectedUser.uid}
                onClick={() => handleToggleAccountStatus(selectedUser)}
              >
                {(selectedUser.accountStatus || 'Active') === 'Active'
                  ? t('admin.deactivateBtn')
                  : t('admin.activateBtn')}
              </Button>
            </div>
          )}

          {loadingActivity ? (
            <p>{t('common.loading')}</p>
          ) : (
            <div className="ot-analytics-grid">
              <div>
                <h3 style={{ fontSize: '0.98rem', color: 'var(--color-forest-900)', marginBottom: '0.6rem' }}>
                  {t('admin.kpiTotalBatches')} ({formatNumber(userActivity.batches.length)})
                </h3>
                {userActivity.batches.length === 0 ? (
                  <p className="ot-sc-empty">{t('farmer.noMatchingTitle')}</p>
                ) : (
                  <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {userActivity.batches.slice(0, 8).map((b) => (
                      <li
                        key={b.batchId}
                        style={{
                          padding: '0.6rem 0.8rem',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--color-border)',
                          fontSize: '0.84rem',
                        }}
                      >
                        <strong style={{ fontFamily: 'var(--font-mono)' }}>{b.batchId}</strong> —{' '}
                        {b.cropName} ({formatNumber(b.quantity)} {tEnum('units', b.unit)}) •{' '}
                        {tEnum('stages', b.supplyChainStage, tEnum('status', b.status))}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 style={{ fontSize: '0.98rem', color: 'var(--color-forest-900)', marginBottom: '0.6rem' }}>
                  {t('supplyChain.timelineTitle')} ({formatNumber(userActivity.events.length)})
                </h3>
                {userActivity.events.length === 0 ? (
                  <p className="ot-sc-empty">{t('supplyChain.emptyTimeline')}</p>
                ) : (
                  <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {userActivity.events.slice(0, 8).map((ev) => (
                      <li
                        key={ev.eventId}
                        style={{
                          padding: '0.6rem 0.8rem',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--color-border)',
                          fontSize: '0.84rem',
                        }}
                      >
                        <strong>{tEnum('stages', ev.eventType, ev.eventType)}</strong>{' '}
                        <span style={{ fontFamily: 'var(--font-mono)' }}>{ev.batchId}</span> (
                        {formatNumber(ev.quantity)} {tEnum('units', ev.unit)}) •{' '}
                        {formatDate(ev.eventTimestamp || ev.createdAt, true)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
