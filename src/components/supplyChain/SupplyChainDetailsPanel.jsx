import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { AlertShieldIcon, CheckCircleIcon, MapPinIcon } from '../Icons';
import './SupplyChainDetailsPanel.css';

export function SupplyChainDetailsPanel({
  batch,
  events = [],
  discrepancies = [],
  relationships = [],
}) {
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  if (!batch) return null;

  const rawUnit = batch.unit || 'kg';
  const unitLabel = tEnum('units', rawUnit);
  const farmerQty = batch.quantity ?? '—';
  const distReceived = batch.distributorReceivedQty ?? null;
  const distDispatched = batch.distributorDispatchedQty ?? null;
  const retailerReceived = batch.retailerReceivedQty ?? null;

  return (
    <div className="ot-sc-panel">
      <section className="ot-sc-box" aria-label={t('supplyChain.reconciliationTitle')}>
        <div className="ot-sc-box__head">
          <h3>{t('supplyChain.reconciliationTitle')}</h3>
          <span className={`ot-sc-pill ${discrepancies.length > 0 ? 'is-warn' : 'is-ok'}`}>
            {discrepancies.length > 0 ? <AlertShieldIcon /> : <CheckCircleIcon />}
            <span>
              {discrepancies.length > 0
                ? t('supplyChain.discrepancyCount', { count: formatNumber(discrepancies.length) })
                : t('supplyChain.quantitiesReconciled')}
            </span>
          </span>
        </div>

        <div className="ot-sc-qty-grid">
          <div className="ot-sc-qty-cell">
            <span>{t('supplyChain.farmerCreated')}</span>
            <strong>
              {formatNumber(farmerQty)} {unitLabel}
            </strong>
          </div>
          <div className="ot-sc-qty-cell">
            <span>{t('supplyChain.distReceived')}</span>
            <strong>
              {distReceived !== null
                ? `${formatNumber(distReceived)} ${unitLabel}`
                : t('common.pending')}
            </strong>
          </div>
          <div className="ot-sc-qty-cell">
            <span>{t('supplyChain.distDispatched')}</span>
            <strong>
              {distDispatched !== null
                ? `${formatNumber(distDispatched)} ${unitLabel}`
                : t('common.pending')}
            </strong>
          </div>
          <div className="ot-sc-qty-cell">
            <span>{t('supplyChain.retailerReceived')}</span>
            <strong>
              {retailerReceived !== null
                ? `${formatNumber(retailerReceived)} ${unitLabel}`
                : t('common.pending')}
            </strong>
          </div>
        </div>

        {discrepancies.length > 0 && (
          <div className="ot-sc-discrepancies">
            {discrepancies.map((d, idx) => (
              <div key={d.discrepancyId || d.id || idx} className="ot-sc-disc-item" role="alert">
                <AlertShieldIcon />
                <div>
                  <strong>{t('supplyChain.discrepancyAt', { stage: d.stage })}</strong>
                  <p>{d.reason}</p>
                  <span>
                    {formatNumber(d.expectedQuantity)} → {formatNumber(d.actualQuantity)}{' '}
                    {tEnum('units', d.unit || rawUnit)} ({d.difference > 0 ? '+' : ''}
                    {formatNumber(d.difference)} {tEnum('units', d.unit || rawUnit)})
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {(batch.parentBatchId || relationships.length > 0) && (
        <section className="ot-sc-box" aria-label={t('supplyChain.lineageTitle')}>
          <div className="ot-sc-box__head">
            <h3>{t('supplyChain.lineageTitle')}</h3>
          </div>

          {batch.parentBatchId && (
            <p className="ot-sc-lineage-line">
              {t('supplyChain.splitFromParent')}{' '}
              <Link to={`/verify/${batch.parentBatchId}`} className="ot-sc-batch-link">
                {batch.parentBatchId}
              </Link>
            </p>
          )}

          {relationships.length > 0 && (
            <div className="ot-sc-children">
              {relationships.map((rel) => {
                const childId = rel.childBatchId || rel.batchId;
                const qty = rel.childQuantity ?? rel.quantity;
                return (
                  <Link key={childId} to={`/verify/${childId}`} className="ot-sc-child-chip">
                    <strong>{childId}</strong>
                    <span>
                      {formatNumber(qty)} {tEnum('units', rel.unit || rawUnit)}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      <section className="ot-sc-box" aria-label={t('supplyChain.timelineTitle')}>
        <div className="ot-sc-box__head">
          <h3>{t('supplyChain.timelineTitle')}</h3>
          <span className="ot-sc-count">{formatNumber(events.length)}</span>
        </div>

        {events.length === 0 ? (
          <p className="ot-sc-empty">{t('supplyChain.emptyTimeline')}</p>
        ) : (
          <ol className="ot-sc-timeline">
            {events.map((ev, idx) => {
              const rawEventType = ev.eventType || ev.action;
              const eventLabel = tEnum('stages', rawEventType);
              const actorName = ev.responsibleUserName || ev.actorName;
              const actorRole = tEnum('roles', ev.responsibleRole || ev.actorRole);
              const timestamp = ev.eventTimestamp || ev.timestamp || ev.createdAt;
              return (
                <li
                  key={ev.eventId || ev.id || `${rawEventType}-${idx}`}
                  className="ot-sc-timeline__item"
                >
                  <div className="ot-sc-timeline__top">
                    <strong>
                      {formatNumber(idx + 1)}. {eventLabel}
                    </strong>
                    {ev.newStage && (
                      <span className="ot-sc-stage-tag">{tEnum('stages', ev.newStage)}</span>
                    )}
                  </div>

                  {ev.previousStage && ev.newStage && (
                    <div className="ot-sc-timeline__stages">
                      {tEnum('stages', ev.previousStage)} → {tEnum('stages', ev.newStage)}
                    </div>
                  )}

                  {(ev.notes || ev.details) && (
                    <p className="ot-sc-timeline__notes">{ev.notes || ev.details}</p>
                  )}

                  <div className="ot-sc-timeline__meta">
                    {ev.location && (
                      <span>
                        <MapPinIcon /> {ev.location}
                      </span>
                    )}
                    {ev.quantity !== null && ev.quantity !== undefined && (
                      <span>
                        {formatNumber(ev.quantity)} {tEnum('units', ev.unit || rawUnit)}
                      </span>
                    )}
                    {ev.transportRef && <span>{ev.transportRef}</span>}
                    <span>
                      {actorName} ({actorRole}) • {formatDate(timestamp, true)}
                    </span>
                  </div>

                  {ev.supportingImageUrl && (
                    <img
                      src={ev.supportingImageUrl}
                      alt={eventLabel}
                      className="ot-sc-timeline__img"
                    />
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
