import React, { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { StatusBadge } from '../../components/farmer/StatusBadge';
import { PaginationBar } from '../../components/admin/PaginationBar';
import { SupplyChainDetailsPanel } from '../../components/supplyChain/SupplyChainDetailsPanel';
import { SearchIcon } from '../../components/Icons';
import { paginateItems } from '../../utils/adminAnalytics';
import {
  getBatchDiscrepancies,
  getBatchFullTimeline,
  getBatchRelationships,
} from '../../services/supplyChainService';
import '../farmer/FarmerPages.css';
import './AdminPages.css';

export function AdminBatchesPage() {
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  const { batches, loading, error, dataScope } = useOutletContext();

  const [searchTerm, setSearchTerm] = useState('');
  const [cropFilter, setCropFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [riskFilter, setRiskFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [selectedBatch, setSelectedBatch] = useState(null);
  const [detailData, setDetailData] = useState({
    events: [],
    discrepancies: [],
    relationships: [],
  });
  const [loadingDetails, setLoadingDetails] = useState(false);

  const scopedBatches = useMemo(
    () => batches.filter((b) => (dataScope === 'demo' ? Boolean(b.isDemo) : !b.isDemo)),
    [batches, dataScope]
  );

  const uniqueCrops = useMemo(() => {
    const set = new Set(scopedBatches.map((b) => b.cropName).filter(Boolean));
    return Array.from(set).sort();
  }, [scopedBatches]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedBatches.filter((b) => {
      const riskLevel = b.riskLevel || 'Low';
      const matchesQ =
        !q ||
        String(b.batchId || '').toLowerCase().includes(q) ||
        String(b.farmerName || '').toLowerCase().includes(q);
      const matchesCrop = cropFilter === 'All' || b.cropName === cropFilter;
      const matchesStatus = statusFilter === 'All' || b.status === statusFilter;
      const matchesRisk = riskFilter === 'All' || riskLevel === riskFilter;
      return matchesQ && matchesCrop && matchesStatus && matchesRisk;
    });
  }, [scopedBatches, searchTerm, cropFilter, statusFilter, riskFilter]);

  const paged = useMemo(() => paginateItems(filtered, page, 10), [filtered, page]);

  useEffect(() => {
    if (!selectedBatch?.batchId) return;
    let cancelled = false;
    setLoadingDetails(true);

    Promise.all([
      getBatchFullTimeline(selectedBatch.batchId).catch(() => []),
      getBatchDiscrepancies(selectedBatch.batchId).catch(() => []),
      getBatchRelationships(selectedBatch.batchId).catch(() => []),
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

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('admin.batchesEyebrow')}</span>
          <h1 className="ot-f-page__title">
            {t('admin.batchesTitle')} (
            {dataScope === 'demo'
              ? t('common.demoSandbox', { count: formatNumber(scopedBatches.length) })
              : t('common.productionRecords', { count: formatNumber(scopedBatches.length) })}
            )
          </h1>
          <p className="ot-f-page__sub">{t('admin.batchesSub')}</p>
        </div>
      </div>

      {error && (
        <div className="ot-alert ot-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="ot-f-card">
        <div className="ot-admin-toolbar">
          <div className="ot-f-search">
            <SearchIcon />
            <input
              type="search"
              placeholder={t('admin.batchesSearchPlaceholder')}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            aria-label={t('admin.allCrops')}
            value={cropFilter}
            onChange={(e) => {
              setCropFilter(e.target.value);
              setPage(1);
            }}
            className="ot-f-select"
          >
            <option value="All">{t('admin.allCrops')}</option>
            {uniqueCrops.map((crop) => (
              <option key={crop} value={crop}>
                {crop}
              </option>
            ))}
          </select>

          <select
            aria-label={t('farmer.allStatuses')}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="ot-f-select"
          >
            <option value="All">{t('farmer.allStatuses')}</option>
            <option value="Pending">{tEnum('status', 'Pending')}</option>
            <option value="Active">{tEnum('status', 'Active')}</option>
            <option value="Completed">{tEnum('status', 'Completed')}</option>
            <option value="Rejected">{tEnum('status', 'Rejected')}</option>
          </select>

          <select
            aria-label={t('admin.allRiskLevels')}
            value={riskFilter}
            onChange={(e) => {
              setRiskFilter(e.target.value);
              setPage(1);
            }}
            className="ot-f-select"
          >
            <option value="All">{t('admin.allRiskLevels')}</option>
            <option value="Critical">{tEnum('severity', 'Critical')}</option>
            <option value="High">{tEnum('severity', 'High')}</option>
            <option value="Medium">{tEnum('severity', 'Medium')}</option>
            <option value="Low">{tEnum('severity', 'Low')}</option>
          </select>
        </div>

        {loading ? (
          <div className="ot-f-empty">{t('common.loading')}</div>
        ) : paged.items.length === 0 ? (
          <div className="ot-f-empty">
            <h3>{t('farmer.noMatchingTitle')}</h3>
            <p>{t('farmer.noMatchingDesc')}</p>
          </div>
        ) : (
          <>
            <div className="ot-f-table-wrap" style={{ display: 'block' }}>
              <table className="ot-f-table">
                <thead>
                  <tr>
                    <th>{t('farmer.colBatchId')}</th>
                    <th>{t('farmer.colCrop')}</th>
                    <th>{t('farmer.colQuantity')}</th>
                    <th>{t('verify.currentStageLabel')}</th>
                    <th>{t('farmer.colCreatedDate')}</th>
                    <th>{t('farmer.colStatus')}</th>
                    <th>{t('admin.riskScoresTitle')}</th>
                    <th>{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.items.map((b) => {
                    const riskScore = Number(b.riskScore ?? 0);
                    const riskLevel = b.riskLevel || 'Low';
                    const availQty =
                      b.availableQtyForDispatch ??
                      b.retailerReceivedQty ??
                      b.distributorReceivedQty ??
                      b.quantity;
                    return (
                      <tr key={b.batchId}>
                        <td>
                          <span className="ot-f-batch-code">{b.batchId}</span>
                          {b.parentBatchId && (
                            <div style={{ fontSize: '0.73rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
                              {t('supplyChain.splitFromParent')} {b.parentBatchId}
                            </div>
                          )}
                        </td>
                        <td>
                          <strong>{b.cropName}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                            {b.farmerName}
                          </div>
                        </td>
                        <td>
                          {formatNumber(b.quantity)} {tEnum('units', b.unit)} /{' '}
                          <strong>{formatNumber(availQty)}</strong> {tEnum('units', b.unit)}
                        </td>
                        <td>{tEnum('stages', b.supplyChainStage, tEnum('status', b.status))}</td>
                        <td>{formatDate(b.createdAt)}</td>
                        <td>
                          <StatusBadge status={b.status} />
                        </td>
                        <td>
                          <span className={`ot-risk-pill is-${riskLevel.toLowerCase()}`}>
                            {formatNumber(riskScore)}/100 ({tEnum('severity', riskLevel)})
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                            <button
                              type="button"
                              className="ot-f-activity__btn"
                              style={{ cursor: 'pointer' }}
                              onClick={() => setSelectedBatch(b)}
                            >
                              {t('admin.historySplitsBtn')}
                            </button>
                            <Link
                              to={`/verify/${b.batchId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ot-f-activity__btn"
                            >
                              {t('admin.publicViewBtn')}
                            </Link>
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

      {selectedBatch && (
        <section className="ot-f-page" aria-label="Selected batch history">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.35rem', color: 'var(--color-forest-900)' }}>
              {t('supplyChain.timelineTitle')}: {selectedBatch.batchId}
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
        </section>
      )}
    </div>
  );
}
