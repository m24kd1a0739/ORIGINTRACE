import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  subscribeAllAlertsForAdmin,
  subscribeAllBatchesForAdmin,
} from '../../services/anomalyService';
import {
  subscribeAllUsersForAdmin,
  subscribeAuditLogsForAdmin,
  subscribeDiscrepanciesForAdmin,
} from '../../services/adminService';
import { useLanguage } from '../../context/LanguageContext';
import { Logo } from '../Logo';
import { Button } from '../Button';
import { LanguageSelector } from '../LanguageSelector';
import {
  ActivityIcon,
  AlertShieldIcon,
  CloseIcon,
  DashboardIcon,
  FileTextIcon,
  GlobeIcon,
  LogOutIcon,
  MenuIcon,
  PackageIcon,
  ShieldCheckIcon,
  SproutIcon,
  UsersIcon,
} from '../Icons';
import '../farmer/FarmerLayout.css';

const ADMIN_NAV_ITEMS = [
  { to: '/dashboard/admin', key: 'admin.navOverview', icon: DashboardIcon, end: true },
  { to: '/dashboard/admin/users', key: 'admin.navUsers', icon: UsersIcon },
  { to: '/dashboard/admin/batches', key: 'admin.navBatches', icon: PackageIcon },
  { to: '/dashboard/admin/anomalies', key: 'admin.navAnomalies', icon: AlertShieldIcon },
  { to: '/dashboard/admin/analytics', key: 'admin.navAnalytics', icon: ActivityIcon },
  { to: '/dashboard/admin/geography', key: 'admin.navGeography', icon: GlobeIcon },
  { to: '/dashboard/admin/reports', key: 'admin.navReports', icon: FileTextIcon },
  { to: '/dashboard/admin/audit', key: 'admin.navAudit', icon: ShieldCheckIcon },
  { to: '/dashboard/admin/demo', key: 'admin.navDemo', icon: SproutIcon },
];

export function AdminLayout() {
  const { currentUser, userProfile, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [users, setUsers] = useState([]);
  const [batches, setBatches] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [discrepancies, setDiscrepancies] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dataScope, setDataScope] = useState('production');

  useEffect(() => {
    setLoading(true);
    setError('');
    const flags = {
      users: false,
      batches: false,
      alerts: false,
      discrepancies: false,
      auditLogs: false,
    };

    const checkReady = () => {
      if (Object.values(flags).every(Boolean)) {
        setLoading(false);
      }
    };

    const onErr = (msg) => {
      setError(msg);
      setLoading(false);
    };

    let unsubUsers = () => {};
    let unsubBatches = () => {};
    let unsubAlerts = () => {};
    let unsubDiscs = () => {};
    let unsubLogs = () => {};

    try {
      unsubUsers = subscribeAllUsersForAdmin((list) => {
        setUsers(list);
        flags.users = true;
        checkReady();
      }, onErr);

      unsubBatches = subscribeAllBatchesForAdmin((list) => {
        setBatches(list);
        flags.batches = true;
        checkReady();
      }, onErr);

      unsubAlerts = subscribeAllAlertsForAdmin((list) => {
        setAlerts(list);
        flags.alerts = true;
        checkReady();
      }, onErr);

      unsubDiscs = subscribeDiscrepanciesForAdmin((list) => {
        setDiscrepancies(list);
        flags.discrepancies = true;
        checkReady();
      }, onErr);

      unsubLogs = subscribeAuditLogsForAdmin((list) => {
        setAuditLogs(list);
        flags.auditLogs = true;
        checkReady();
      }, onErr);
    } catch (err) {
      setError(err.message || 'Unable to connect to Cloud Firestore.');
      setLoading(false);
    }

    return () => {
      unsubUsers();
      unsubBatches();
      unsubAlerts();
      unsubDiscs();
      unsubLogs();
    };
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const displayName = userProfile?.fullName || currentUser?.displayName || 'Admin';

  return (
    <div className="ot-farmer-shell">
      {sidebarOpen && (
        <div
          className="ot-farmer-shell__backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`ot-farmer-sidebar ${sidebarOpen ? 'is-open' : ''}`}
        aria-label="Admin command center navigation"
      >
        <div className="ot-farmer-sidebar__top">
          <div className="ot-farmer-sidebar__brand-row">
            <Logo tone="dark" size="sm" showTagline />
            <button
              type="button"
              className="ot-farmer-sidebar__close"
              onClick={() => setSidebarOpen(false)}
              aria-label={t('nav.closeSidebar')}
            >
              <CloseIcon />
            </button>
          </div>
          <div className="ot-farmer-sidebar__role-tag">{t('admin.portalTag')}</div>
        </div>

        <nav className="ot-farmer-sidebar__nav">
          <ul>
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `ot-farmer-sidebar__link ${isActive ? 'is-active' : ''}`
                    }
                    onClick={() => setSidebarOpen(false)}
                  >
                    <Icon />
                    <span>{t(item.key)}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ot-farmer-sidebar__footer">
          <div className="ot-farmer-sidebar__user">
            <div className="ot-farmer-sidebar__avatar" aria-hidden="true">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div className="ot-farmer-sidebar__user-meta">
              <strong>{displayName}</strong>
              <span>{userProfile?.email || t('enums.roles.Admin')}</span>
            </div>
          </div>

          <div className="ot-farmer-sidebar__footer-actions">
            <Link to="/" className="ot-farmer-sidebar__home">
              {t('common.home')}
            </Link>
            <button
              type="button"
              className="ot-farmer-sidebar__logout"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <LogOutIcon />
              <span>{loggingOut ? t('common.signingOut') : t('common.logout')}</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="ot-farmer-main-wrap">
        <header className="ot-farmer-topbar">
          <div className="ot-farmer-topbar__left">
            <button
              type="button"
              className="ot-farmer-topbar__menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label={t('nav.openSidebar')}
            >
              <MenuIcon />
              <span>{t('common.menu')}</span>
            </button>
            <div className="ot-farmer-topbar__crumb">
              <span className="ot-farmer-topbar__pill">AG-02 {t('admin.portalTag')}</span>
            </div>
          </div>

          <div className="ot-farmer-topbar__right" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
            <LanguageSelector variant="compact" />
            <Button
              variant={dataScope === 'production' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setDataScope('production')}
            >
              {t('common.productionRecords', { count: batches.filter((b) => !b.isDemo).length })}
            </Button>
            <Button
              variant={dataScope === 'demo' ? 'emerald' : 'outline'}
              size="sm"
              onClick={() => setDataScope('demo')}
            >
              {t('common.demoSandbox', { count: batches.filter((b) => Boolean(b.isDemo)).length })}
            </Button>
          </div>
        </header>

        <main className="ot-farmer-content">
          <Outlet
            context={{
              users,
              batches,
              alerts,
              discrepancies,
              auditLogs,
              loading,
              error,
              displayName,
              dataScope,
              setDataScope,
            }}
          />
        </main>
      </div>
    </div>
  );
}
