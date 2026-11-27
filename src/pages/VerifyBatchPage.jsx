import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { Logo } from '../components/Logo';
import { Button } from '../components/Button';
import { LanguageSelector } from '../components/LanguageSelector';
import {
  AlertShieldIcon,
  CalendarIcon,
  CheckCircleIcon,
  MapPinIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  SproutIcon,
  StoreIcon,
  TruckIcon,
} from '../components/Icons';
import { SupplyChainDetailsPanel } from '../components/supplyChain/SupplyChainDetailsPanel';
import { getPublicBatchVerification } from '../services/verificationService';
import { mapFirestoreError } from '../services/farmerService';
import {
  evaluateCertificationStatus,
  evaluateVerificationStatus,
} from '../utils/verificationStatus';
import './VerifyBatchPage.css';

export function VerifyBatchPage() {
  const { batchId } = useParams();
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lookupResult, setLookupResult] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    getPublicBatchVerification(batchId)
      .then((result) => {
        if (!cancelled) setLookupResult(result);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.code === 'app/firebase-not-configured' ? t('errors.firebaseNotConfigured') : mapFirestoreError(err));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [batchId, t]);

  const record = lookupResult?.record || null;
  const verification = evaluateVerificationStatus(record);
  const certification = evaluateCertificationStatus(record);
  const historyList = Array.isArray(record?.history) ? record.history : [];
  const discrepanciesList = Array.isArray(record?.discrepancies) ? record.discrepancies : [];
  const childBatchesList = Array.isArray(record?.childBatches) ? record.childBatches : [];
  const riskScore = Number(record?.riskScore ?? 0);
  const riskLevel = record?.riskLevel || 'Low';
  const riskReasons = Array.isArray(record?.riskReasons) ? record.riskReasons : [];

  const verificationStatusText =
    verification.tone === 'available'
      ? t('verify.statusAvailable')
      : verification.tone === 'incomplete'
        ? t('verify.statusIncomplete')
        : verification.tone === 'suspicious'
          ? t('verify.statusSuspicious')
          : t('verify.statusUnavailable');

  const verificationHeadline =
    verification.tone === 'available'
      ? t('verify.headlineAvailable')
      : verification.tone === 'incomplete'
        ? t('verify.headlineIncomplete')
        : verification.tone === 'suspicious'
          ? t('verify.headlineSuspicious')
          : verification.headline;

  const certExplanation =
    certification.status === 'Verified'
      ? t('verify.certExplainVerified')
      : certification.status === 'Claimed'
        ? t('verify.certExplainClaimed')
        : t('verify.certExplainNotProvided');

  return (
    <div className="ot-verify-page">
      <header className="ot-verify-header">
        <div className="container ot-verify-header__inner">
          <Logo size="sm" showTagline />
          <div className="ot-verify-header__actions">
            <LanguageSelector variant="compact" />
            <Link to="/scan" className="ot-verify-scan-link">
              <QrCodeIcon />
              <span>{t('verify.scanAnother')}</span>
            </Link>
            <Link to="/" className="ot-verify-home-link">
              {t('common.home')}
            </Link>
          </div>
        </div>
      </header>

      <main className="container ot-verify-main">
        {loading ? (
          <div className="ot-verify-state-card" role="status">
            <span className="ot-verify-spinner" aria-hidden="true" />
            <h1>{t('verify.loadingTitle')}</h1>
            <p>{t('verify.loadingDesc', { batchId })}</p>
          </div>
        ) : error ? (
          <div className="ot-verify-state-card ot-verify-state-card--error" role="alert">
            <AlertShieldIcon />
            <h1>{t('verify.errorTitle')}</h1>
            <p>{error}</p>
            <div className="ot-verify-state-actions">
              <Button variant="primary" size="md" onClick={() => window.location.reload()}>
                {t('verify.retryBtn')}
              </Button>
              <Link to="/scan" className="ot-verify-outline-btn">
                {t('verify.openScannerBtn')}
              </Link>
            </div>
          </div>
        ) : !record ? (
          <div className="ot-verify-state-card ot-verify-state-card--unavailable" role="status">
            <AlertShieldIcon />
            <span className="ot-verify-status-pill ot-verify-status-pill--unavailable">
              {t('verify.unavailableBadge')}
            </span>
            <h1>{t('verify.notFoundTitle')}</h1>
            <p>
              {lookupResult?.invalidFormat
                ? t('verify.invalidFormatDesc', { batchId })
                : t('verify.notFoundDesc', { batchId: lookupResult?.batchId || batchId })}
            </p>
            <div className="ot-verify-state-actions">
              <Link to="/scan" className="ot-verify-emerald-btn">
                {t('verify.scanDifferentBtn')}
              </Link>
              <Link to="/" className="ot-verify-outline-btn">
                {t('verify.returnHomeBtn')}
              </Link>
            </div>
          </div>
        ) : (
          <div className="ot-verify-content animate-fade-up">
            <section
              className={`ot-verify-banner ot-verify-banner--${verification.tone}`}
              aria-label={t('verify.passportTitle')}
            >
              <div className="ot-verify-banner__head">
                <div className="ot-verify-banner__badge-row">
                  <span className={`ot-verify-status-pill ot-verify-status-pill--${verification.tone}`}>
                    {verification.tone === 'suspicious' ? <AlertShieldIcon /> : <ShieldCheckIcon />}
                    <span>{verificationStatusText}</span>
                  </span>
                  <span className="ot-verify-batch-id">{record.batchId}</span>
                  {record.isDemo && (
                    <span
                      style={{
                        padding: '0.24rem 0.62rem',
                        borderRadius: '9999px',
                        backgroundColor: '#fef3c7',
                        color: '#92400e',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                      }}
                    >
                      {t('verify.demoRecordBadge')}
                    </span>
                  )}
                </div>
                <h1 className="ot-verify-banner__title">{record.cropName}</h1>
                <p className="ot-verify-banner__sub">
                  {record.variety} • {tEnum('cropCategories', record.cropCategory)} •{' '}
                  {t('verify.stagePrefix')} <strong>{tEnum('stages', record.supplyChainStage)}</strong>
                </p>
              </div>

              <div className="ot-verify-banner__explain">
                <p className="ot-verify-banner__headline">{verificationHeadline}</p>
                {verification.warnings.length > 0 && (
                  <ul className="ot-verify-notes is-warning">
                    {verification.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <div className="ot-verify-grid">
              <section className="ot-verify-card" aria-label={t('verify.passportTitle')}>
                <div className="ot-verify-card__head">
                  <h2>{t('verify.passportTitle')}</h2>
                  <span className="ot-verify-method-pill">
                    <SproutIcon />
                    <span>{tEnum('farmingMethods', record.farmingMethod)}</span>
                  </span>
                </div>

                {record.cropImageUrl && (
                  <img
                    src={record.cropImageUrl}
                    alt={`${record.cropName}`}
                    className="ot-verify-photo"
                  />
                )}

                <dl className="ot-verify-dl">
                  <div>
                    <dt>{t('verify.cropNameLabel')}</dt>
                    <dd>
                      {record.cropName} ({record.variety})
                    </dd>
                  </div>
                  <div>
                    <dt>{t('verify.batchIdLabel')}</dt>
                    <dd className="is-mono">{record.batchId}</dd>
                  </div>
                  <div>
                    <dt>{t('verify.farmNameLabel')}</dt>
                    <dd>{record.farmName || t('common.notSpecified')}</dd>
                  </div>
                  <div>
                    <dt>{t('verify.farmerNameLabel')}</dt>
                    <dd>{record.farmerName || t('common.notSpecified')}</dd>
                  </div>
                  <div>
                    <dt>
                      <MapPinIcon /> {t('verify.farmLocationLabel')}
                    </dt>
                    <dd>{record.farmLocation || t('common.notProvided')}</dd>
                  </div>
                  <div>
                    <dt>
                      <CalendarIcon /> {t('verify.harvestDateLabel')}
                    </dt>
                    <dd>{formatDate(record.harvestDate)}</dd>
                  </div>
                  <div>
                    <dt>{t('verify.originalQtyLabel')}</dt>
                    <dd>
                      {formatNumber(record.quantity)} {tEnum('units', record.unit)}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('verify.farmingMethodLabel')}</dt>
                    <dd>{tEnum('farmingMethods', record.farmingMethod)}</dd>
                  </div>
                  <div>
                    <dt>{t('verify.currentStageLabel')}</dt>
                    <dd>{tEnum('stages', record.supplyChainStage || record.status)}</dd>
                  </div>
                </dl>

                {(record.distributorName || record.retailerName) && (
                  <div
                    style={{
                      display: 'grid',
                      gap: '0.85rem',
                      marginTop: '1.15rem',
                      paddingTop: '1.15rem',
                      borderTop: '1px solid var(--color-border)',
                    }}
                  >
                    {record.distributorName && (
                      <div
                        style={{
                          padding: '0.9rem 1rem',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--color-surface-soft)',
                          border: '1px solid var(--color-border)',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            fontWeight: 700,
                            color: 'var(--color-forest-900)',
                            marginBottom: '0.3rem',
                          }}
                        >
                          <TruckIcon style={{ width: '1rem', height: '1rem', color: 'var(--color-emerald-600)' }} />
                          <span>{t('verify.distributorJourney', { name: record.distributorName })}</span>
                        </div>
                        <p style={{ fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                          {t('verify.hubLabel')} {record.distributorLocation || t('common.unavailable')} •{' '}
                          {t('verify.receivedLabel')}{' '}
                          {record.distributorReceivedQty !== null && record.distributorReceivedQty !== undefined
                            ? `${formatNumber(record.distributorReceivedQty)} ${tEnum('units', record.unit)}`
                            : '—'}{' '}
                          • {t('verify.dispatchedLabel')}{' '}
                          {record.distributorDispatchedQty !== null && record.distributorDispatchedQty !== undefined
                            ? `${formatNumber(record.distributorDispatchedQty)} ${tEnum('units', record.unit)}`
                            : t('common.pending')}
                          {record.dispatchDestination ? ` → ${record.dispatchDestination}` : ''}
                          {record.dispatchTransportRef ? ` (${record.dispatchTransportRef})` : ''}
                        </p>
                      </div>
                    )}

                    {record.retailerName && (
                      <div
                        style={{
                          padding: '0.9rem 1rem',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--color-surface-soft)',
                          border: '1px solid var(--color-border)',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            fontWeight: 700,
                            color: 'var(--color-forest-900)',
                            marginBottom: '0.3rem',
                          }}
                        >
                          <StoreIcon style={{ width: '1rem', height: '1rem', color: 'var(--color-emerald-600)' }} />
                          <span>{t('verify.retailerJourney', { name: record.retailerName })}</span>
                        </div>
                        <p style={{ fontSize: '0.86rem', color: 'var(--color-text-secondary)' }}>
                          {t('verify.locationLabel')}{' '}
                          {record.retailLocation || record.dispatchDestination || t('common.pending')} •{' '}
                          {t('verify.receivedLabel')}{' '}
                          {record.retailerReceivedQty !== null &&
                          record.retailerReceivedQty !== undefined
                            ? `${formatNumber(record.retailerReceivedQty)} ${tEnum('units', record.unit)}`
                            : t('verify.pendingAcceptance')}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </section>

              <div className="ot-verify-side">
                <section
                  className={`ot-verify-card ot-verify-cert ot-verify-cert--${certification.tone}`}
                  aria-label={t('verify.certHeading')}
                >
                  <div className="ot-verify-cert__top">
                    <h2>{t('verify.certHeading')}</h2>
                    <span className={`ot-verify-cert-pill ot-verify-cert-pill--${certification.tone}`}>
                      {certification.status === 'Verified' ? (
                        <CheckCircleIcon />
                      ) : (
                        <ShieldCheckIcon />
                      )}
                      <span>{tEnum('certStatus', certification.status)}</span>
                    </span>
                  </div>

                  <p className="ot-verify-cert__explain">{certExplanation}</p>

                  <dl className="ot-verify-cert__details">
                    <div>
                      <dt>{t('verify.certNameLabel')}</dt>
                      <dd>{record.certificationName || t('common.notProvided')}</dd>
                    </div>
                    <div>
                      <dt>{t('verify.certIdLabel')}</dt>
                      <dd className="is-mono">{record.certificationId || t('common.notProvided')}</dd>
                    </div>
                  </dl>

                  <p className="ot-verify-cert__disclaimer">{t('verify.certDisclaimer')}</p>
                </section>

                <section className="ot-verify-card" aria-label={t('verify.consistencyHeading')}>
                  <div className="ot-verify-cert__top">
                    <h2>{t('verify.consistencyHeading')}</h2>
                    <span
                      className={`ot-verify-cert-pill ${
                        riskScore > 0 ? 'ot-verify-cert-pill--claimed' : 'ot-verify-cert-pill--verified'
                      }`}
                    >
                      <span>
                        {t('verify.riskSummaryLabel', {
                          score: formatNumber(riskScore),
                          level: tEnum('severity', riskLevel),
                        })}
                      </span>
                    </span>
                  </div>

                  {riskReasons.length === 0 ? (
                    <p className="ot-verify-cert__explain" style={{ marginBottom: '0.65rem' }}>
                      {t('verify.noActiveAnomalies')}
                    </p>
                  ) : (
                    <ul
                      style={{
                        margin: '0 0 0.75rem',
                        paddingLeft: '1.15rem',
                        listStyle: 'disc',
                        fontSize: '0.86rem',
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      {riskReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  )}

                  <p className="ot-verify-cert__disclaimer">{t('verify.riskDisclaimer')}</p>
                </section>

                <SupplyChainDetailsPanel
                  batch={record}
                  events={historyList}
                  discrepancies={discrepanciesList}
                  relationships={childBatchesList}
                  publicMode
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
