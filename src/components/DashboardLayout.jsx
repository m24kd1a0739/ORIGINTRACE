import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Logo } from './Logo';
import { Button } from './Button';
import { LogOutIcon, ShieldCheckIcon, UserIcon } from './Icons';
import './DashboardLayout.css';

export function DashboardLayout({ roleTitle, roleSubtitle, capabilities = [] }) {
  const { userProfile, currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="ot-dash">
      <header className="ot-dash__header">
        <div className="container ot-dash__header-inner">
          <Logo size="sm" showTagline />
          <div className="ot-dash__header-actions">
            <Link to="/" className="ot-dash__home-link">
              Landing Page
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              disabled={loggingOut}
              iconLeft={<LogOutIcon />}
            >
              {loggingOut ? 'Signing out...' : 'Logout'}
            </Button>
          </div>
        </div>
      </header>

      <main className="container ot-dash__main">
        <section className="ot-dash__hero">
          <div className="ot-dash__hero-copy">
            <span className="ot-dash__role-pill">
              <ShieldCheckIcon />
              <span>Authenticated Role: {userProfile?.role}</span>
            </span>
            <h1 className="ot-dash__title">{roleTitle}</h1>
            <p className="ot-dash__subtitle">{roleSubtitle}</p>
          </div>

          <aside className="ot-dash__profile-card" aria-label="Authenticated profile details">
            <div className="ot-dash__profile-head">
              <span className="ot-dash__avatar" aria-hidden="true">
                <UserIcon />
              </span>
              <div>
                <h2 className="ot-dash__profile-name">
                  {userProfile?.fullName || currentUser?.displayName || 'ORIGINTRACE Member'}
                </h2>
                <span className="ot-dash__profile-role">{userProfile?.role} Portal</span>
              </div>
            </div>
            <dl className="ot-dash__profile-meta">
              <div>
                <dt>Email</dt>
                <dd>{userProfile?.email || currentUser?.email}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{userProfile?.phone || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Session Status</dt>
                <dd className="is-verified">Active &amp; Role-Verified</dd>
              </div>
            </dl>
          </aside>
        </section>

        <section className="ot-dash__modules" aria-label="Role module readiness">
          <div className="ot-dash__modules-head">
            <h2>Workspace Modules</h2>
            <span>Authentication Active • Ready for Traceability Modules</span>
          </div>
          <div className="ot-dash__grid">
            {capabilities.map((item) => (
              <article key={item.title} className="ot-dash__card">
                <span className="ot-dash__card-tag">{item.tag}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
