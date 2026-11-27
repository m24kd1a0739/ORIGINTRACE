import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { resetDemoScenarios, seedDemoScenarios } from '../../services/anomalyService';
import { mapFirestoreError } from '../../services/farmerService';
import '../farmer/FarmerPages.css';
import './AdminPages.css';

const DEMO_SPECIFICATIONS = [
  {
    batchId: 'ORG-2026-9001',
    title: 'TEST 1: Normal Grading Loss (100 → 100 → 95 kg)',
    expected: 'No quantity mismatch (0 alerts, Risk Score 0)',
  },
  {
    batchId: 'ORG-2026-9002',
    title: 'TEST 2: Excess Dispatch (100 kg created → 120 kg dispatched)',
    expected: 'Critical Quantity Mismatch (+20 kg excess, Risk Score 30)',
  },
  {
    batchId: 'ORG-2026-9003',
    title: 'TEST 3: Missing Stage (Farmer → Retailer directly)',
    expected: 'High Missing Supply-Chain Stage alert (Risk Score 20)',
  },
  {
    batchId: 'ORG-2026-9004',
    title: 'TEST 4: Invalid Sequence (Retailer receives before Dispatch)',
    expected: 'High Invalid Event Sequence alert (Risk Score 25)',
  },
  {
    batchId: 'ORG-2026-9005',
    title: 'TEST 5: Duplicate Dispatch Event',
    expected: 'Medium Duplicate Event alert (Risk Score 10+)',
  },
];

export function AdminDemoPage() {
  const { currentUser } = useAuth();
  const { t, tEnum, formatNumber } = useLanguage();
  const { batches, alerts, displayName, setDataScope } = useOutletContext();

  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const demoBatchesMap = useMemo(() => {
    const map = new Map();
    batches.filter((b) => Boolean(b.isDemo)).forEach((b) => map.set(b.batchId, b));
    return map;
  }, [batches]);

  const demoAlertsByBatch = useMemo(() => {
    const map = new Map();
    alerts
      .filter((a) => Boolean(a.isDemo))
      .forEach((a) => {
        const list = map.get(a.batchId) || [];
        list.push(a);
        map.set(a.batchId, list);
      });
    return map;
  }, [alerts]);

  const handleSeed = async () => {
    setBusy('seed');
    setError('');
    setSuccess('');
    try {
      await seedDemoScenarios(currentUser.uid, displayName);
      setDataScope('demo');
      setSuccess(
        'All 5 clearly labelled DEMO scenarios (ORG-2026-9001..9005) have been saved and analyzed in Firestore.'
      );
    } catch (err) {
      setError(mapFirestoreError(err, t));
    } finally {
      setBusy('');
    }
  };

  const handleReset = async () => {
    setBusy('reset');
    setError('');
    setSuccess('');
    try {
      await resetDemoScenarios();
      setSuccess(t('admin.resetDemoBtn'));
    } catch (err) {
      setError(mapFirestoreError(err, t));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-demo-badge" style={{ marginBottom: '0.45rem' }}>
            {t('admin.demoBadge')}
          </span>
          <h1 className="ot-f-page__title">{t('admin.demoTitle')}</h1>
          <p className="ot-f-page__sub">{t('admin.demoSub')}</p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
          <Button
            variant="emerald"
            size="md"
            onClick={handleSeed}
            disabled={Boolean(busy)}
          >
            {busy === 'seed' ? t('admin.seedingDemoBtn') : t('admin.seedDemoBtn')}
          </Button>
          <Button
            variant="outline"
            size="md"
            onClick={handleReset}
            disabled={Boolean(busy)}
          >
            {busy === 'reset' ? t('admin.resettingDemoBtn') : t('admin.resetDemoBtn')}
          </Button>
        </div>
      </div>

      {error && (
        <div className="ot-alert ot-alert--error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="ot-alert ot-alert--success" role="status">
          {success}
        </div>
      )}

      <div className="ot-f-card">
        <div className="ot-f-table-wrap" style={{ display: 'block' }}>
          <table className="ot-f-table">
            <thead>
              <tr>
                <th>Demo Batch ID</th>
                <th>Scenario</th>
                <th>Expected Outcome</th>
                <th>Live Firestore Result</th>
                <th>Verify QR Page</th>
              </tr>
            </thead>
            <tbody>
              {DEMO_SPECIFICATIONS.map((spec) => {
                const batch = demoBatchesMap.get(spec.batchId);
                const batchAlerts = demoAlertsByBatch.get(spec.batchId) || [];
                return (
                  <tr key={spec.batchId}>
                    <td>
                      <span className="ot-f-batch-code">{spec.batchId}</span>
                      <div style={{ marginTop: '0.25rem' }}>
                        <span className="ot-demo-badge">DEMO</span>
                      </div>
                    </td>
                    <td>
                      <strong>{spec.title}</strong>
                    </td>
                    <td style={{ fontSize: '0.84rem' }}>{spec.expected}</td>
                    <td>
                      {!batch ? (
                        <span style={{ color: 'var(--color-text-muted)', fontSize: '0.84rem' }}>
                          Not seeded yet
                        </span>
                      ) : (
                        <div>
                          <span className={`ot-risk-pill is-${String(batch.riskLevel || 'Low').toLowerCase()}`}>
                            {formatNumber(batch.riskScore ?? 0)}/100 (
                            {tEnum('severity', batch.riskLevel || 'Low')})
                          </span>
                          <div style={{ fontSize: '0.78rem', marginTop: '0.25rem', color: 'var(--color-text-secondary)' }}>
                            {batchAlerts.length === 0
                              ? '0'
                              : batchAlerts
                                  .map(
                                    (a) =>
                                      `${tEnum('anomalyCategory', a.category, a.categoryLabel)} (${tEnum('severity', a.severity)})`
                                  )
                                  .join(', ')}
                          </div>
                        </div>
                      )}
                    </td>
                    <td>
                      {batch ? (
                        <Link
                          to={`/verify/${spec.batchId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ot-f-activity__btn"
                        >
                          {t('admin.verifyPageBtn')} ({spec.batchId})
                        </Link>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
