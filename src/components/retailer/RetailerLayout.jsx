import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  ensureRetailerDirectoryEntry,
  subscribeRetailerBatches,
} from '../../services/supplyChainService';
import { mapFirestoreError } from '../../services/farmerService';
import { useLanguage } from '../../context/LanguageContext';
import { Logo } from '../Logo';
import { Button } from '../Button';
import { LanguageSelector } from '../LanguageSelector';
import {
  CloseIcon,
  DashboardIcon,
  LogOutIcon,
  MenuIcon,
  PackageIcon,
  QrCodeIcon,
  StoreIcon,
} from '../Icons';
import '../farmer/FarmerLayout.css';

const RETAILER_NAV_ITEMS = [
  { to: '/dashboard/retailer', key: 'retailer.navOverview', icon: DashboardIcon, end: true },
  { to: '/dashboard/retailer/receive', key: 'retailer.navReceive', icon: QrCodeIcon },
  { to: '/dashboard/retailer/stock', key: 'retailer.navStock', icon: StoreIcon },
];

export function RetailerLayout() {
  const { currentUser, userProfile, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [batches, setBatches] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(true);
  const [batchesError, setBatchesError] = useState('');

  const retailerUid = currentUser?.uid;
  const displayName = userProfile?.fullName || currentUser?.displayName || 'Retailer';

  useEffect(() => {
    if (!retailerUid) return undefined;
    ensureRetailerDirectoryEntry(retailerUid, displayName).catch(() => {});

    setBatchesLoading(true);
    setBatchesError('');

    let unsubscribe = () => {};
    try {
      unsubscribe = subscribeRetailerBatches(
        retailerUid,
        (items) => {
          setBatches(items);
          setBatchesLoading(false);
        },
        (errMessage) => {
          setBatchesError(errMessage);
          setBatchesLoading(false);
        }
      );
    } catch (err) {
      setBatchesError(mapFirestoreError(err));
      setBatchesLoading(false);
    }

    return () => unsubscribe();
  }, [retailerUid, displayName]);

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
    } catch (err) {
      setBatchesError(mapFirestoreError(err));
    } finally {
      setLoggingOut(false);
    }
  };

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
        aria-label="Retailer workspace navigation"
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
          <div className="ot-farmer-sidebar__role-tag">{t('retailer.portalTag')}</div>
        </div>

        <nav className="ot-farmer-sidebar__nav">
          <ul>
            {RETAILER_NAV_ITEMS.map((item) => {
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
              <span>{userProfile?.email || t('enums.roles.Retailer')}</span>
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
              <span className="ot-farmer-topbar__pill">AG-02 {t('retailer.portalTag')}</span>
            </div>
          </div>

          <div className="ot-farmer-topbar__right" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
            <LanguageSelector variant="compact" />
            <Button
              variant="emerald"
              size="sm"
              iconLeft={<PackageIcon />}
              onClick={() => navigate('/dashboard/retailer/receive')}
            >
              {t('retailer.receiveBtn')}
            </Button>
          </div>
        </header>

        <main className="ot-farmer-content">
          <Outlet
            context={{
              batches,
              batchesLoading,
              batchesError,
              displayName,
            }}
          />
        </main>
      </div>
    </div>
  );
}
