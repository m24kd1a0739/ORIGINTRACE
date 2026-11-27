import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { StatusBadge } from '../../components/farmer/StatusBadge';
import { QrCodeModal } from '../../components/farmer/QrCodeModal';
import { PackageIcon, PlusCircleIcon, QrCodeIcon, SearchIcon } from '../../components/Icons';
import { BATCH_STATUSES, FARMING_METHODS } from '../../utils/farmerValidation';
import './FarmerPages.css';

export function MyBatchesPage() {
  const { batches, batchesLoading, batchesError } = useOutletContext();
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  const navigate = useNavigate();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [methodFilter, setMethodFilter] = useState('All');
  const [qrBatch, setQrBatch] = useState(null);

  const filteredBatches = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return batches.filter((batch) => {
      const matchesStatus = statusFilter === 'All' || batch.status === statusFilter;
      const matchesMethod = methodFilter === 'All' || batch.farmingMethod === methodFilter;
      const matchesQuery =
        !q ||
        String(batch.batchId || '').toLowerCase().includes(q) ||
        String(batch.cropName || '').toLowerCase().includes(q) ||
        String(batch.variety || '').toLowerCase().includes(q) ||
        String(batch.cropCategory || '').toLowerCase().includes(q);
      return matchesStatus && matchesMethod && matchesQuery;
    });
  }, [batches, searchTerm, statusFilter, methodFilter]);

  const resetFilters = () => {
    setSearchTerm('');
    setStatusFilter('All');
    setMethodFilter('All');
  };

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('farmer.batchesEyebrow')}</span>
          <h1 className="ot-f-page__title">{t('farmer.batchesTitle')}</h1>
          <p className="ot-f-page__sub">{t('farmer.batchesSub')}</p>
        </div>

        <Button
          variant="emerald"
          size="md"
          iconLeft={<PlusCircleIcon />}
          onClick={() => navigate('/dashboard/farmer/create-batch')}
        >
          {t('farmer.createBatchBtn')}
        </Button>
      </div>

      {batchesError && (
        <div className="ot-alert ot-alert--error" role="alert">
          {batchesError}
        </div>
      )}

      <div className="ot-f-card">
        <div className="ot-f-toolbar">
          <div className="ot-f-search">
            <SearchIcon />
            <input
              type="search"
              aria-label={t('farmer.searchPlaceholder')}
              placeholder={t('farmer.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            aria-label={t('farmer.allStatuses')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ot-f-select"
          >
            <option value="All">{t('farmer.allStatuses')}</option>
            {BATCH_STATUSES.map((status) => (
              <option key={status} value={status}>
                {tEnum('status', status)}
              </option>
            ))}
          </select>

          <select
            aria-label={t('farmer.allMethods')}
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="ot-f-select"
          >
            <option value="All">{t('farmer.allMethods')}</option>
            {FARMING_METHODS.map((method) => (
              <option key={method} value={method}>
                {tEnum('farmingMethods', method)}
              </option>
            ))}
          </select>
        </div>

        {batchesLoading ? (
          <div className="ot-f-empty">{t('farmer.loadingBatches')}</div>
        ) : batches.length === 0 ? (
          <div className="ot-f-empty">
            <PackageIcon className="ot-f-empty__icon" />
            <h3>{t('farmer.noBatchesTitle')}</h3>
            <p>{t('farmer.noBatchesDesc')}</p>
            <Button
              variant="emerald"
              size="md"
              iconLeft={<PlusCircleIcon />}
              onClick={() => navigate('/dashboard/farmer/create-batch')}
            >
              {t('farmer.createBatchBtn')}
            </Button>
          </div>
        ) : filteredBatches.length === 0 ? (
          <div className="ot-f-empty">
            <h3>{t('farmer.noMatchingTitle')}</h3>
            <p>{t('farmer.noMatchingDesc')}</p>
            <Button variant="outline" size="sm" onClick={resetFilters}>
              {t('farmer.resetFilters')}
            </Button>
          </div>
        ) : (
          <>
            <div className="ot-f-table-wrap">
              <table className="ot-f-table">
                <thead>
                  <tr>
                    <th>{t('farmer.colBatchId')}</th>
                    <th>{t('farmer.colCrop')}</th>
                    <th>{t('farmer.colQuantity')}</th>
                    <th>{t('farmer.colHarvestDate')}</th>
                    <th>{t('farmer.colStatus')}</th>
                    <th>{t('farmer.colCreatedDate')}</th>
                    <th>{t('farmer.colAction')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBatches.map((batch) => (
                    <tr key={batch.batchId}>
                      <td>
                        <span className="ot-f-batch-code">{batch.batchId}</span>
                      </td>
                      <td>
                        <strong>{batch.cropName}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                          {batch.variety} • {tEnum('farmingMethods', batch.farmingMethod)}
                        </div>
                      </td>
                      <td>
                        {formatNumber(batch.quantity)} {tEnum('units', batch.unit)}
                      </td>
                      <td>{formatDate(batch.harvestDate)}</td>
                      <td>
                        <StatusBadge status={batch.status} />
                      </td>
                      <td>{formatDate(batch.createdAt)}</td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                          <Link
                            to={`/dashboard/farmer/batches/${batch.batchId}`}
                            className="ot-f-activity__btn"
                          >
                            {t('farmer.viewDetailsBtn')}
                          </Link>
                          <button
                            type="button"
                            className="ot-f-activity__btn"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              cursor: 'pointer',
                              borderColor: 'var(--color-emerald-500)',
                              color: 'var(--color-emerald-600)',
                            }}
                            onClick={() => setQrBatch(batch)}
                          >
                            <QrCodeIcon style={{ width: '0.95rem', height: '0.95rem' }} />
                            <span>{t('farmer.viewQrBtn')}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ot-f-mobile-list">
              {filteredBatches.map((batch) => (
                <article key={batch.batchId} className="ot-f-mobile-card">
                  <div className="ot-f-mobile-card__top">
                    <span className="ot-f-batch-code">{batch.batchId}</span>
                    <StatusBadge status={batch.status} />
                  </div>
                  <div>
                    <strong style={{ color: 'var(--color-forest-900)', fontSize: '1rem' }}>
                      {batch.cropName} ({batch.variety})
                    </strong>
                  </div>
                  <div className="ot-f-mobile-card__meta">
                    <div>
                      <span>{t('farmer.colQuantity')}</span>
                      <strong>
                        {formatNumber(batch.quantity)} {tEnum('units', batch.unit)}
                      </strong>
                    </div>
                    <div>
                      <span>{t('farmer.colHarvestDate')}</span>
                      <strong>{formatDate(batch.harvestDate)}</strong>
                    </div>
                    <div>
                      <span>{t('farmer.colCreatedDate')}</span>
                      <strong>{formatDate(batch.createdAt)}</strong>
                    </div>
                    <div>
                      <span>{t('farmer.farmingMethodLabel')}</span>
                      <strong>{tEnum('farmingMethods', batch.farmingMethod)}</strong>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <Link
                      to={`/dashboard/farmer/batches/${batch.batchId}`}
                      className="ot-f-activity__btn"
                    >
                      {t('farmer.viewDetailsBtn')} →
                    </Link>
                    <button
                      type="button"
                      className="ot-f-activity__btn"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        cursor: 'pointer',
                        borderColor: 'var(--color-emerald-500)',
                        color: 'var(--color-emerald-600)',
                      }}
                      onClick={() => setQrBatch(batch)}
                    >
                      <QrCodeIcon style={{ width: '0.95rem', height: '0.95rem' }} />
                      <span>{t('farmer.viewQrBtn')}</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      <QrCodeModal
        batch={qrBatch}
        isOpen={Boolean(qrBatch)}
        onClose={() => setQrBatch(null)}
      />
    </div>
  );
}
