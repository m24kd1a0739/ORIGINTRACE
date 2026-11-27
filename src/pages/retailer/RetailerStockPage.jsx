import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { StatusBadge } from '../../components/farmer/StatusBadge';
import { QrCodeModal } from '../../components/farmer/QrCodeModal';
import { SupplyChainDetailsPanel } from '../../components/supplyChain/SupplyChainDetailsPanel';
import { QrCodeIcon, SearchIcon } from '../../components/Icons';
import {
  getBatchDiscrepancies,
  getBatchFullTimeline,
  getBatchRelationships,
  updateRetailerStockStage,
} from '../../services/supplyChainService';
import { mapFirestoreError } from '../../services/farmerService';
import '../farmer/FarmerPages.css';

const RETAILER_STAGES = [
  'Distributor Dispatched',
  'Retailer Received',
  'Available to Consumer',
  'Batch Sold / Closed',
  'Delivery Rejected',
];

export function RetailerStockPage() {
  const { currentUser } = useAuth();
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  const { batches, batchesLoading, batchesError, displayName } = useOutletContext();

  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState('All');
  const [qrBatch, setQrBatch] = useState(null);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [detailData, setDetailData] = useState({ events: [], discrepancies: [], relationships: [] });
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return batches.filter((b) => {
      const stage = b.supplyChainStage || b.status;
      const matchesStage = stageFilter === 'All' || stage === stageFilter;
      const matchesQ =
        !q ||
        String(b.batchId || '').toLowerCase().includes(q) ||
        String(b.cropName || '').toLowerCase().includes(q);
      return matchesStage && matchesQ;
    });
  }, [batches, searchTerm, stageFilter]);

  useEffect(() => {
    if (!selectedBatch?.batchId) return;
    let cancelled = false;
    setLoadingDetails(true);

    Promise.all([
      getBatchFullTimeline(selectedBatch.batchId),
      getBatchDiscrepancies(selectedBatch.batchId),
      getBatchRelationships(selectedBatch.batchId),
    ])
      .then(([events, discrepancies, relationships]) => {
        if (!cancelled) setDetailData({ events, discrepancies, relationships });
      })
      .finally(() => {
        if (!cancelled) setLoadingDetails(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBatch]);

  const handleStockTransition = async (batch, mode) => {
    setActionError('');
    setActionSuccess('');
    setActionBusy(batch.batchId);
    try {
      await updateRetailerStockStage({
        batchId: batch.batchId,
        retailerUid: currentUser.uid,
        retailerName: displayName,
        mode,
      });
      setActionSuccess(
        mode === 'publish'
          ? t('retailer.publishedSuccess', { batchId: batch.batchId })
          : t('retailer.closedSuccess', { batchId: batch.batchId })
      );
      if (selectedBatch?.batchId === batch.batchId) {
        setSelectedBatch({
          ...batch,
          supplyChainStage: mode === 'publish' ? 'Available to Consumer' : 'Batch Sold / Closed',
          status: 'Completed',
          retailerSold: mode === 'close',
        });
      }
    } catch (err) {
      setActionError(mapFirestoreError(err));
    } finally {
      setActionBusy('');
    }
  };

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('retailer.navStock')}</span>
          <h1 className="ot-f-page__title">{t('retailer.stockTitle')}</h1>
          <p className="ot-f-page__sub">{t('retailer.stockSub')}</p>
        </div>
      </div>

      {batchesError && (
        <div className="ot-alert ot-alert--error" role="alert">
          {batchesError}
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
              placeholder={t('farmer.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            aria-label={t('common.filter')}
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="ot-f-select"
          >
            <option value="All">{t('common.all')}</option>
            {RETAILER_STAGES.map((st) => (
              <option key={st} value={st}>
                {tEnum('stages', st)}
              </option>
            ))}
          </select>
        </div>

        {batchesLoading ? (
          <div className="ot-f-empty">{t('retailer.loadingBatches')}</div>
        ) : filtered.length === 0 ? (
          <div className="ot-f-empty">
            <h3>{t('farmer.noMatchingTitle')}</h3>
          </div>
        ) : (
          <div className="ot-f-table-wrap" style={{ display: 'block' }}>
            <table className="ot-f-table">
              <thead>
                <tr>
                  <th>{t('farmer.colBatchId')}</th>
                  <th>{t('farmer.colCrop')}</th>
                  <th>{t('retailer.kpiReceived')}</th>
                  <th>{t('verify.currentStageLabel')}</th>
                  <th>{t('farmer.colStatus')}</th>
                  <th>{t('farmer.colCreatedDate')}</th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => {
                  const stage = b.supplyChainStage || b.status;
                  return (
                    <tr key={b.batchId}>
                      <td>
                        <span className="ot-f-batch-code">{b.batchId}</span>
                      </td>
                      <td>
                        <strong>{b.cropName}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                          {b.distributorName || b.farmerName}
                        </div>
                      </td>
                      <td>
                        {formatNumber(
                          b.retailerReceivedQty ?? b.distributorDispatchedQty ?? b.quantity
                        )}{' '}
                        {tEnum('units', b.unit)}
                      </td>
                      <td>{tEnum('stages', stage)}</td>
                      <td>
                        <StatusBadge status={b.status} />
                      </td>
                      <td>{formatDate(b.updatedAt || b.createdAt)}</td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                          {stage === 'Retailer Received' && (
                            <Button
                              variant="emerald"
                              size="sm"
                              disabled={actionBusy === b.batchId}
                              onClick={() => handleStockTransition(b, 'publish')}
                            >
                              {t('retailer.publishBtn')}
                            </Button>
                          )}
                          {(stage === 'Retailer Received' || stage === 'Available to Consumer') &&
                            !b.retailerSold && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={actionBusy === b.batchId}
                                onClick={() => handleStockTransition(b, 'close')}
                              >
                                {t('retailer.closeBtn')}
                              </Button>
                            )}
                          <button
                            type="button"
                            className="ot-f-activity__btn"
                            style={{ cursor: 'pointer' }}
                            onClick={() => setSelectedBatch(b)}
                          >
                            {t('supplyChain.timelineTitle')}
                          </button>
                          <button
                            type="button"
                            className="ot-f-activity__btn"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              cursor: 'pointer',
                              borderColor: 'var(--color-emerald-500)',
                              color: 'var(--color-emerald-600)',
                            }}
                            onClick={() => setQrBatch(b)}
                          >
                            <QrCodeIcon style={{ width: '0.9rem', height: '0.9rem' }} />
                            <span>QR</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedBatch && (
        <div className="ot-f-page">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: '1.35rem',
                color: 'var(--color-forest-900)',
              }}
            >
              {selectedBatch.batchId}
            </h2>
            <button
              type="button"
              className="ot-f-activity__btn"
              style={{ cursor: 'pointer' }}
              onClick={() => setSelectedBatch(null)}
            >
              {t('common.close')}
            </button>
          </div>
          {loadingDetails ? (
            <div className="ot-f-card">{t('common.loading')}</div>
          ) : (
            <SupplyChainDetailsPanel
              batch={selectedBatch}
              events={detailData.events}
              discrepancies={detailData.discrepancies}
              relationships={detailData.relationships}
            />
          )}
        </div>
      )}

      <QrCodeModal batch={qrBatch} isOpen={Boolean(qrBatch)} onClose={() => setQrBatch(null)} />
    </div>
  );
}
