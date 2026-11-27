import React, { useMemo } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { StatusBadge } from '../../components/farmer/StatusBadge';
import { LanguageSelector } from '../../components/LanguageSelector';
import { ClockIcon, PackageIcon, QrCodeIcon, TruckIcon } from '../../components/Icons';
import '../farmer/FarmerOverview.css';

export function DistributorOverview() {
  const navigate = useNavigate();
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  const { batches, batchesLoading, batchesError, displayName } = useOutletContext();

  const stats = useMemo(() => {
    const totalReceived = batches.filter((b) => Number(b.distributorReceivedQty) > 0).length;
    const inTransit = batches.filter(
      (b) => b.supplyChainStage === 'Distributor Dispatched'
    ).length;
    const delivered = batches.filter(
      (b) =>
        b.supplyChainStage === 'Retailer Received' ||
        b.supplyChainStage === 'Available to Consumer' ||
        b.supplyChainStage === 'Batch Sold / Closed' ||
        b.status === 'Completed'
    ).length;
    const pendingAcceptanceOrReady = batches.filter(
      (b) =>
        b.supplyChainStage === 'Distributor Received' && Number(b.availableQtyForDispatch) > 0
    ).length;

    return { totalReceived, inTransit, delivered, pendingAcceptanceOrReady };
  }, [batches]);

  const recentBatches = useMemo(() => batches.slice(0, 6), [batches]);

  return (
    <div className="ot-f-overview animate-fade-up">
      <section className="ot-f-welcome">
        <div className="ot-f-welcome__copy">
          <span className="ot-f-welcome__eyebrow">
            <TruckIcon />
            <span>{t('distributor.overviewEyebrow')}</span>
          </span>
          <h1 className="ot-f-welcome__title">{t('distributor.welcome', { name: displayName })}</h1>
          <p className="ot-f-welcome__sub">{t('distributor.overviewSub')}</p>
        </div>

        <div className="ot-f-welcome__actions">
          <Button
            variant="emerald"
            size="md"
            iconLeft={<QrCodeIcon />}
            onClick={() => navigate('/dashboard/distributor/receive')}
          >
            {t('distributor.receiveBtn')}
          </Button>
          <Button
            variant="outline"
            size="md"
            iconLeft={<TruckIcon />}
            onClick={() => navigate('/dashboard/distributor/dispatch')}
          >
            {t('distributor.dispatchBtn')}
          </Button>
          <Button
            variant="outline"
            size="md"
            iconLeft={<PackageIcon />}
            onClick={() => navigate('/dashboard/distributor/split')}
          >
            {t('distributor.splitBtn')}
          </Button>
        </div>
      </section>

      {batchesError && (
        <div className="ot-alert ot-alert--error" role="alert">
          {batchesError}
        </div>
      )}

      <section aria-label={t('distributor.kpiReceived')}>
        <div className="ot-f-kpis">
          <article className="ot-f-kpi ot-f-kpi--primary">
            <span className="ot-f-kpi__label">{t('distributor.kpiReceived')}</span>
            <strong className="ot-f-kpi__value">
              {batchesLoading ? '—' : formatNumber(stats.totalReceived)}
            </strong>
            <span className="ot-f-kpi__meta">{t('distributor.kpiReceivedMeta')}</span>
          </article>

          <article className="ot-f-kpi">
            <span className="ot-f-kpi__label">{t('distributor.kpiInTransit')}</span>
            <strong className="ot-f-kpi__value is-emerald">
              {batchesLoading ? '—' : formatNumber(stats.inTransit)}
            </strong>
            <span className="ot-f-kpi__meta">{t('distributor.kpiInTransitMeta')}</span>
          </article>

          <article className="ot-f-kpi">
            <span className="ot-f-kpi__label">{t('distributor.kpiDelivered')}</span>
            <strong className="ot-f-kpi__value">
              {batchesLoading ? '—' : formatNumber(stats.delivered)}
            </strong>
            <span className="ot-f-kpi__meta">{t('distributor.kpiDeliveredMeta')}</span>
          </article>

          <article className="ot-f-kpi">
            <span className="ot-f-kpi__label">{t('distributor.kpiReady')}</span>
            <strong className="ot-f-kpi__value is-amber">
              {batchesLoading ? '—' : formatNumber(stats.pendingAcceptanceOrReady)}
            </strong>
            <span className="ot-f-kpi__meta">{t('distributor.kpiReadyMeta')}</span>
          </article>
        </div>
      </section>

      <section className="ot-f-panel" aria-label={t('distributor.recentTitle')}>
        <div className="ot-f-panel__head">
          <div>
            <h2>{t('distributor.recentTitle')}</h2>
            <p>{t('distributor.recentSub')}</p>
          </div>
          {batches.length > 0 && (
            <Link to="/dashboard/distributor/batches" className="ot-f-panel__more">
              {t('distributor.viewAllBatches')}
            </Link>
          )}
        </div>

        {batchesLoading ? (
          <div className="ot-f-empty">{t('distributor.loadingBatches')}</div>
        ) : recentBatches.length === 0 ? (
          <div className="ot-f-empty">
            <TruckIcon className="ot-f-empty__icon" />
            <h3>{t('distributor.emptyTitle')}</h3>
            <p>{t('distributor.emptyDesc')}</p>
            <Button
              variant="emerald"
              size="md"
              iconLeft={<QrCodeIcon />}
              onClick={() => navigate('/dashboard/distributor/receive')}
            >
              {t('distributor.receiveFirstBtn')}
            </Button>
          </div>
        ) : (
          <ul className="ot-f-activity">
            {recentBatches.map((batch) => (
              <li key={batch.batchId} className="ot-f-activity__item">
                <div className="ot-f-activity__left">
                  <span className="ot-f-activity__id">{batch.batchId}</span>
                  <div>
                    <strong className="ot-f-activity__crop">
                      {batch.cropName} ({batch.variety})
                    </strong>
                    <span className="ot-f-activity__meta">
                      {tEnum('stages', batch.supplyChainStage || batch.status)} •{' '}
                      {formatNumber(batch.distributorReceivedQty ?? batch.quantity)}{' '}
                      {tEnum('units', batch.unit)}
                    </span>
                  </div>
                </div>
                <div className="ot-f-activity__right">
                  <StatusBadge status={batch.status} />
                  <span className="ot-f-activity__time">
                    <ClockIcon />
                    {formatDate(batch.updatedAt || batch.createdAt, true)}
                  </span>
                  <Link to="/dashboard/distributor/batches" className="ot-f-activity__btn">
                    {t('farmer.viewDetailsBtn')}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <LanguageSelector variant="panel" />
    </div>
  );
}
