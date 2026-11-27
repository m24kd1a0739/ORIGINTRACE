import React, { useEffect, useRef, useState } from 'react';
import { AUTH_ROLES } from '../data/landingData';
import { Button } from './Button';
import { CloseIcon, ShieldCheckIcon } from './Icons';
import './AuthModal.css';

export function AuthModal({ isOpen, mode, onClose, onSwitchMode }) {
  const dialogRef = useRef(null);
  const [selectedRole, setSelectedRole] = useState('Farmer');
  const [submittedMessage, setSubmittedMessage] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    setSubmittedMessage('');
  }, [mode, isOpen]);

  const handleBackdropClick = (event) => {
    if (event.target === dialogRef.current) {
      onClose();
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const actionLabel = mode === 'login' ? 'Sign in' : 'Registration';
    setSubmittedMessage(
      `${actionLabel} for the ${selectedRole} portal is ready for Stage 2 module integration.`
    );
  };

  return (
    <dialog
      ref={dialogRef}
      className="ot-auth-dialog"
      aria-labelledby="auth-modal-title"
      onCancel={onClose}
      onClick={handleBackdropClick}
    >
      <div className="ot-auth-dialog__card">
        <div className="ot-auth-dialog__top">
          <span className="ot-auth-dialog__badge">
            <ShieldCheckIcon />
            <span>ORIGINTRACE Access</span>
          </span>
          <button
            type="button"
            className="ot-auth-dialog__close"
            onClick={onClose}
            aria-label="Close modal"
          >
            <CloseIcon />
          </button>
        </div>

        <h2 id="auth-modal-title" className="ot-auth-dialog__title">
          {mode === 'login' ? 'Welcome back to ORIGINTRACE' : 'Create your ORIGINTRACE account'}
        </h2>
        <p className="ot-auth-dialog__sub">
          {mode === 'login'
            ? 'Access your supply-chain role workspace.'
            : 'Join the farm-to-plate organic verification network.'}
        </p>

        <div className="ot-auth-dialog__tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`ot-auth-dialog__tab ${mode === 'login' ? 'is-active' : ''}`}
            onClick={() => onSwitchMode('login')}
          >
            Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`ot-auth-dialog__tab ${mode === 'register' ? 'is-active' : ''}`}
            onClick={() => onSwitchMode('register')}
          >
            Register
          </button>
        </div>

        <form className="ot-auth-dialog__form" onSubmit={handleSubmit}>
          <fieldset className="ot-auth-dialog__roles">
            <legend>Select Stakeholder Role</legend>
            <div className="ot-auth-dialog__role-grid">
              {AUTH_ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  className={`ot-auth-dialog__role-chip ${selectedRole === role ? 'is-selected' : ''}`}
                  onClick={() => setSelectedRole(role)}
                >
                  {role}
                </button>
              ))}
            </div>
          </fieldset>

          {mode === 'register' && (
            <label className="ot-auth-dialog__field">
              <span>Full Name / Farm Organization</span>
              <input type="text" placeholder="e.g. GreenValley Organic Collective" required />
            </label>
          )}

          <label className="ot-auth-dialog__field">
            <span>Email Address</span>
            <input type="email" placeholder="name@origintrace.org" required />
          </label>

          <label className="ot-auth-dialog__field">
            <span>Password</span>
            <input type="password" placeholder="••••••••" required />
          </label>

          {submittedMessage && (
            <p className="ot-auth-dialog__notice" role="status">
              {submittedMessage}
            </p>
          )}

          <Button type="submit" variant="emerald" size="lg" className="ot-btn--full">
            {mode === 'login' ? `Continue as ${selectedRole}` : `Register as ${selectedRole}`}
          </Button>
        </form>
      </div>
    </dialog>
  );
}
