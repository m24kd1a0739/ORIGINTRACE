import React, { useMemo } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { StatusBadge } from '../../components/farmer/StatusBadge';
import { LanguageSelector } from '../../components/LanguageSelector';
import { ClockIcon, QrCodeIcon, StoreIcon } from '../../components/Icons';
import '../farmer/FarmerOverview.css';

export function RetailerOverview() {
  const navigate = useNavigate();
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  const { batches, batchesLoading, batchesError, displayName } = useOutletContext();

  const stats = useMemo(() => {
    const received = batches.filter((b) => Number(b.retailerReceivedQty) > 0).length;
    const pendingAcceptance = batches.filter(
      (b) => b.supplyChainStage === 'Distributor Dispatched'
    ).length;
    const availableStock = batches.filter(
      (b) =>
        !b.retailerSold &&
        (b.supplyChainStage === 'Retailer Received' ||
          b.supplyChainStage === 'Available to Consumer')
    ).length;
    const soldClosed = batches.filter(
      (b) => Boolean(b.retailerSold) || b.supplyChainStage === 'Batch Sold / Closed'
    ).length;

    return { received, pendingAcceptance, availableStock, soldClosed };
  }, [batches]);

  const recent = useMemo(() => batches.slice(0, 6), [batches]);

  return (
    <div className="ot-f-overview animate-fade-up">
      <section className="ot-f-welcome">
        <div className="ot-f-welcome__copy">
          <span className="ot-f-welcome__eyebrow">
            <StoreIcon />
            <span>{t('retailer.overviewEyebrow')}</span>
          </span>
          <h1 className="ot-f-welcome__title">{t('retailer.welcome', { name: displayName })}</h1>
          <p className="ot-f-welcome__sub">{t('retailer.overviewSub')}</p>
        </div>

        <div className="ot-f-welcome__actions">
          <Button
            variant="emerald"
            size="md"
            iconLeft={<QrCodeIcon />}
            onClick={() => navigate('/dashboard/retailer/receive')}
          >
            {t('retailer.receiveBtn')}
          </Button>
          <Button
            variant="outline"
            size="md"
            iconLeft={<StoreIcon />}
            onClick={() => navigate('/dashboard/retailer/stock')}
          >
            {t('retailer.manageStockBtn')}
          </Button>
        </div>
      </section>

      {batchesError && (
        <div className="ot-alert ot-alert--error" role="alert">
          {batchesError}
        </div>
      )}

      <section aria-label={t('retailer.kpiReceived')}>
        <div className="ot-f-kpis">
          <article className="ot-f-kpi ot-f-kpi--primary">
            <span className="ot-f-kpi__label">{t('retailer.kpiReceived')}</span>
            <strong className="ot-f-kpi__value">
              {batchesLoading ? '—' : formatNumber(stats.received)}
            </strong>
            <span className="ot-f-kpi__meta">{t('retailer.kpiReceivedMeta')}</span>
          </article>

          <article className="ot-f-kpi">
            <span className="ot-f-kpi__label">{t('retailer.kpiPending')}</span>
            <strong className="ot-f-kpi__value is-amber">
              {batchesLoading ? '—' : formatNumber(stats.pendingAcceptance)}
            </strong>
            <span className="ot-f-kpi__meta">{t('retailer.kpiPendingMeta')}</span>
          </article>

          <article className="ot-f-kpi">
            <span className="ot-f-kpi__label">{t('retailer.kpiAvailable')}</span>
            <strong className="ot-f-kpi__value is-emerald">
              {batchesLoading ? '—' : formatNumber(stats.availableStock)}
            </strong>
            <span className="ot-f-kpi__meta">{t('retailer.kpiAvailableMeta')}</span>
          </article>

          <article className="ot-f-kpi">
            <span className="ot-f-kpi__label">{t('retailer.kpiSoldClosed')}</span>
            <strong className="ot-f-kpi__value">
              {batchesLoading ? '—' : formatNumber(stats.soldClosed)}
            </strong>
            <span className="ot-f-kpi__meta">{t('retailer.kpiSoldClosedMeta')}</span>
          </article>
        </div>
      </section>

      <section className="ot-f-panel" aria-label={t('retailer.recentTitle')}>
        <div className="ot-f-panel__head">
          <div>
            <h2>{t('retailer.recentTitle')}</h2>
            <p>{t('retailer.recentSub')}</p>
          </div>
          {batches.length > 0 && (
            <Link to="/dashboard/retailer/stock" className="ot-f-panel__more">
              {t('retailer.viewAllStock')}
            </Link>
          )}
        </div>

        {batchesLoading ? (
          <div className="ot-f-empty">{t('retailer.loadingBatches')}</div>
        ) : recent.length === 0 ? (
          <div className="ot-f-empty">
            <StoreIcon className="ot-f-empty__icon" />
            <h3>{t('retailer.emptyTitle')}</h3>
            <p>{t('retailer.emptyDesc')}</p>
          </div>
        ) : (
          <ul className="ot-f-activity">
            {recent.map((batch) => (
              <li key={batch.batchId} className="ot-f-activity__item">
                <div className="ot-f-activity__left">
                  <span className="ot-f-activity__id">{batch.batchId}</span>
                  <div>
                    <strong className="ot-f-activity__crop">
                      {batch.cropName} ({batch.variety})
                    </strong>
                    <span className="ot-f-activity__meta">
                      {tEnum('stages', batch.supplyChainStage || batch.status)} •{' '}
                      {formatNumber(
                        batch.retailerReceivedQty ??
                          batch.distributorDispatchedQty ??
                          batch.quantity
                      )}{' '}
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
                  <Link
                    to={
                      batch.supplyChainStage === 'Distributor Dispatched'
                        ? '/dashboard/retailer/receive'
                        : '/dashboard/retailer/stock'
                    }
                    className="ot-f-activity__btn"
                  >
                    {batch.supplyChainStage === 'Distributor Dispatched'
                      ? t('retailer.receiveBtn')
                      : t('farmer.viewDetailsBtn')}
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
