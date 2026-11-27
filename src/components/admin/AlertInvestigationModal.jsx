import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../Button';
import { CloseIcon } from '../Icons';
import {
  getAlertInvestigation,
  updateAlertInvestigation,
} from '../../services/anomalyService';
import { mapFirestoreError } from '../../services/farmerService';
import './AlertInvestigationModal.css';

export function AlertInvestigationModal({ alert, isOpen, onClose, adminName }) {
  const { currentUser } = useAuth();
  const { t, tEnum, formatDate } = useLanguage();
  const dialogRef = useRef(null);

  const [loadingInv, setLoadingInv] = useState(false);
  const [nextStatus, setNextStatus] = useState('Under Investigation');
  const [notes, setNotes] = useState('');
  const [resolutionReason, setResolutionReason] = useState('');
  const [auditHistory, setAuditHistory] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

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
    if (!isOpen || !alert?.alertId) return;

    setNextStatus(alert.resolutionStatus || 'Under Investigation');
    setError('');
    setSavedMsg('');
    setLoadingInv(true);

    getAlertInvestigation(alert.alertId)
      .then((inv) => {
        setNotes(inv?.investigationNotes || '');
        setResolutionReason(inv?.resolutionReason || '');
        setAuditHistory(Array.isArray(inv?.auditHistory) ? inv.auditHistory : []);
      })
      .catch(() => {})
      .finally(() => setLoadingInv(false));
  }, [isOpen, alert]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!alert) return;

    setError('');
    setSavedMsg('');

    if (nextStatus === 'Resolved' && resolutionReason.trim().length < 5) {
      setError('Please enter a clear resolution reason (at least 5 characters) before resolving.');
      return;
    }

    setSaving(true);
    try {
      await updateAlertInvestigation({
        alertId: alert.alertId,
        batchId: alert.batchId,
        adminUid: currentUser.uid,
        adminName,
        nextStatus,
        investigationNotes: notes,
        resolutionReason,
        isDemo: Boolean(alert.isDemo),
      });
      const refreshed = await getAlertInvestigation(alert.alertId);
      setAuditHistory(Array.isArray(refreshed?.auditHistory) ? refreshed.auditHistory : []);
      setSavedMsg('Investigation status and audit log saved to Firestore.');
    } catch (err) {
      setError(mapFirestoreError(err, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="ot-inv-dialog"
      aria-labelledby="inv-modal-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      {alert && (
        <div className="ot-inv-dialog__card">
          <div className="ot-inv-dialog__top">
            <div>
              <span className="ot-inv-dialog__id">{alert.alertId}</span>
              <h2 id="inv-modal-title" className="ot-inv-dialog__title">
                {tEnum('anomalyCategory', alert.category, alert.categoryLabel)} — {alert.batchId}
              </h2>
            </div>
            <button
              type="button"
              className="ot-inv-dialog__close"
              onClick={onClose}
              aria-label={t('common.close')}
            >
              <CloseIcon />
            </button>
          </div>

          <div className="ot-inv-dialog__summary">
            <div className="ot-inv-dialog__badges">
              <span className={`ot-sev-pill is-${String(alert.severity).toLowerCase()}`}>
                {tEnum('severity', alert.severity)}
              </span>
              <span className="ot-res-pill">{tEnum('resolutionStatus', alert.resolutionStatus)}</span>
              <span>{formatDate(alert.detectedAt, true)}</span>
            </div>
            <p className="ot-inv-dialog__explain">
              <strong>Reason:</strong> {alert.explanation}
            </p>
            <p className="ot-inv-dialog__action">
              <strong>Suggested Action:</strong> {alert.suggestedAction}
            </p>

            <div className="ot-inv-dialog__evidence">
              <span>Supporting Evidence</span>
              <pre>{JSON.stringify(alert.evidence || {}, null, 2)}</pre>
            </div>
          </div>

          <form className="ot-f-form" onSubmit={handleSubmit}>
            {error && (
              <div className="ot-alert ot-alert--error" role="alert">
                {error}
              </div>
            )}
            {savedMsg && (
              <div className="ot-alert ot-alert--success" role="status">
                {savedMsg}
              </div>
            )}

            <div className="ot-f-form-grid">
              <div className="ot-field">
                <label htmlFor="inv-status" className="ot-field__label">
                  Resolution Status
                </label>
                <select
                  id="inv-status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  disabled={saving || loadingInv}
                  className="ot-f-select"
                >
                  <option value="Open">{tEnum('resolutionStatus', 'Open')}</option>
                  <option value="Under Investigation">
                    {tEnum('resolutionStatus', 'Under Investigation')}
                  </option>
                  <option value="Resolved">{tEnum('resolutionStatus', 'Resolved')}</option>
                </select>
              </div>

              <div className="ot-field">
                <label htmlFor="inv-reason" className="ot-field__label">
                  {tEnum('resolutionStatus', 'Resolved')} ({nextStatus === 'Resolved' ? '*' : t('common.optional')})
                </label>
                <input
                  id="inv-reason"
                  type="text"
                  value={resolutionReason}
                  onChange={(e) => setResolutionReason(e.target.value)}
                  placeholder="e.g. Verified weighbridge slip; clerical typo confirmed"
                  disabled={saving || loadingInv}
                  className="ot-field__input"
                />
              </div>

              <div className="ot-field ot-f-form-grid__full">
                <label htmlFor="inv-notes" className="ot-field__label">
                  Admin Investigation Notes (Private — Never Shown Publicly)
                </label>
                <textarea
                  id="inv-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Document phone call verification, supporting invoices, or corrective actions..."
                  disabled={saving || loadingInv}
                  className="ot-f-textarea"
                />
              </div>
            </div>

            <div className="ot-f-form-actions">
              <Button type="button" variant="outline" size="md" onClick={onClose}>
                {t('common.close')}
              </Button>
              <Button type="submit" variant="emerald" size="md" disabled={saving || loadingInv}>
                {saving ? t('common.loading') : t('common.save')}
              </Button>
            </div>
          </form>

          {auditHistory.length > 0 && (
            <div className="ot-inv-dialog__audit">
              <h3>{t('admin.recentAuditHeading')}</h3>
              <ul>
                {auditHistory.map((item, idx) => (
                  <li key={`${item.timestamp}-${idx}`}>
                    <strong>{item.action}</strong> ({tEnum('resolutionStatus', item.status)}) —{' '}
                    {item.note}
                    <span>
                      {item.actorName} • {formatDate(item.timestamp, true)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
