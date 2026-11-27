import React, { useMemo } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { StatusBadge } from '../../components/farmer/StatusBadge';
import {
  ArrowRightIcon,
  ClockIcon,
  MapPinIcon,
  PackageIcon,
  PlusCircleIcon,
  SproutIcon,
  UserIcon,
} from '../../components/Icons';
import './FarmerOverview.css';

export function FarmerOverview() {
  const navigate = useNavigate();
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  const {
    batches,
    batchesLoading,
    batchesError,
    farmProfile,
    profileLoading,
    displayName,
  } = useOutletContext();

  const stats = useMemo(() => {
    const total = batches.length;
    const active = batches.filter((b) => b.status === 'Active').length;
    const completed = batches.filter((b) => b.status === 'Completed').length;
    const pending = batches.filter((b) => b.status === 'Pending').length;
    return { total, active, completed, pending };
  }, [batches]);

  const recentBatches = useMemo(() => batches.slice(0, 5), [batches]);

  return (
    <div className="ot-f-overview animate-fade-up">
      <section className="ot-f-welcome">
        <div className="ot-f-welcome__copy">
          <span className="ot-f-welcome__eyebrow">
            <SproutIcon />
            <span>{t('farmer.overviewEyebrow')}</span>
          </span>
          <h1 className="ot-f-welcome__title">{t('farmer.welcome', { name: displayName })}</h1>
          <p className="ot-f-welcome__sub">
            {farmProfile
              ? `${farmProfile.farmName} • ${farmProfile.village}, ${farmProfile.district}, ${farmProfile.state} (${tEnum('farmingMethods', farmProfile.farmingMethod)})`
              : profileLoading
                ? t('farmer.profileLoading')
                : t('farmer.profilePrompt')}
          </p>
        </div>

        <div className="ot-f-welcome__actions">
          <Button
            variant="emerald"
            size="md"
            iconLeft={<PlusCircleIcon />}
            onClick={() => navigate('/dashboard/farmer/create-batch')}
          >
            {t('farmer.createBatchBtn')}
          </Button>
          <Button
            variant="outline"
            size="md"
            iconLeft={<PackageIcon />}
            onClick={() => navigate('/dashboard/farmer/batches')}
          >
            {t('farmer.myBatchesBtn')}
          </Button>
          <Button
            variant="outline"
            size="md"
            iconLeft={<UserIcon />}
            onClick={() => navigate('/dashboard/farmer/profile')}
          >
            {farmProfile ? t('farmer.editProfileBtn') : t('farmer.setupProfileBtn')}
          </Button>
        </div>
      </section>

      {batchesError && (
        <div className="ot-alert ot-alert--error" role="alert">
          {batchesError}
        </div>
      )}

      {!profileLoading && !farmProfile && (
        <div className="ot-f-banner-note">
          <div className="ot-f-banner-note__text">
            <MapPinIcon />
            <span>{t('farmer.incompleteBanner')}</span>
          </div>
          <Link to="/dashboard/farmer/profile" className="ot-f-banner-note__link">
            {t('farmer.completeProfileLink')}
          </Link>
        </div>
      )}

      <section aria-label={t('farmer.kpiTotal')}>
        <div className="ot-f-kpis">
          <article className="ot-f-kpi ot-f-kpi--primary">
            <span className="ot-f-kpi__label">{t('farmer.kpiTotal')}</span>
            <strong className="ot-f-kpi__value">
              {batchesLoading ? '—' : formatNumber(stats.total)}
            </strong>
            <span className="ot-f-kpi__meta">{t('farmer.kpiTotalMeta')}</span>
          </article>

          <article className="ot-f-kpi">
            <span className="ot-f-kpi__label">{t('farmer.kpiActive')}</span>
            <strong className="ot-f-kpi__value is-emerald">
              {batchesLoading ? '—' : formatNumber(stats.active)}
            </strong>
            <span className="ot-f-kpi__meta">{t('farmer.kpiActiveMeta')}</span>
          </article>

          <article className="ot-f-kpi">
            <span className="ot-f-kpi__label">{t('farmer.kpiCompleted')}</span>
            <strong className="ot-f-kpi__value">
              {batchesLoading ? '—' : formatNumber(stats.completed)}
            </strong>
            <span className="ot-f-kpi__meta">{t('farmer.kpiCompletedMeta')}</span>
          </article>

          <article className="ot-f-kpi">
            <span className="ot-f-kpi__label">{t('farmer.kpiPending')}</span>
            <strong className="ot-f-kpi__value is-amber">
              {batchesLoading ? '—' : formatNumber(stats.pending)}
            </strong>
            <span className="ot-f-kpi__meta">{t('farmer.kpiPendingMeta')}</span>
          </article>
        </div>
      </section>

      <section className="ot-f-panel" aria-label={t('farmer.recentActivity')}>
        <div className="ot-f-panel__head">
          <div>
            <h2>{t('farmer.recentActivity')}</h2>
            <p>{t('farmer.recentSub')}</p>
          </div>
          {batches.length > 0 && (
            <Link to="/dashboard/farmer/batches" className="ot-f-panel__more">
              {t('farmer.viewAllBatches')} <ArrowRightIcon />
            </Link>
          )}
        </div>

        {batchesLoading ? (
          <div className="ot-f-empty">{t('farmer.loadingBatches')}</div>
        ) : recentBatches.length === 0 ? (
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
                      {formatNumber(batch.quantity)} {tEnum('units', batch.unit)} •{' '}
                      {formatDate(batch.harvestDate)}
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
                    to={`/dashboard/farmer/batches/${batch.batchId}`}
                    className="ot-f-activity__btn"
                  >
                    {t('farmer.viewDetailsBtn')}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
