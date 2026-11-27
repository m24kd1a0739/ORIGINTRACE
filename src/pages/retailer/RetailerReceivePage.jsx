import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { BatchQrScannerModal } from '../../components/supplyChain/BatchQrScannerModal';
import { StatusBadge } from '../../components/farmer/StatusBadge';
import { AlertShieldIcon, QrCodeIcon, SearchIcon, UploadIcon } from '../../components/Icons';
import { validateAndCompressImageFile } from '../../utils/farmerValidation';
import {
  getNowDateTimeLocalValue,
  validateRetailerReceiveForm,
} from '../../utils/supplyChainValidation';
import { lookupBatchById, receiveBatchAsRetailer } from '../../services/supplyChainService';
import { mapFirestoreError } from '../../services/farmerService';
import '../../components/auth/FormField.css';
import '../farmer/FarmerPages.css';

export function RetailerReceivePage() {
  const { currentUser } = useAuth();
  const { t, tEnum } = useLanguage();
  const { batches, displayName } = useOutletContext();

  const pendingDeliveries = useMemo(
    () => batches.filter((b) => b.supplyChainStage === 'Distributor Dispatched'),
    [batches]
  );

  const [searchBatchId, setSearchBatchId] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [foundBatch, setFoundBatch] = useState(null);

  const [form, setForm] = useState({
    receivedQuantity: '',
    retailLocation: '',
    receivedDateTime: getNowDateTimeLocalValue(),
    decision: 'accept',
    notes: '',
    supportingImageUrl: '',
    supportingImageName: '',
  });
  const [errors, setErrors] = useState({});
  const [imageProcessing, setImageProcessing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitResult, setSubmitResult] = useState(null);

  const selectBatchForReceipt = (batch) => {
    setFoundBatch(batch);
    setSearchBatchId(batch.batchId);
    setLookupError('');
    setSubmitError('');
    setSubmitResult(null);
    const expected = batch.distributorDispatchedQty ?? batch.distributorReceivedQty ?? batch.quantity;
    setForm((p) => ({
      ...p,
      receivedQuantity: String(expected ?? ''),
      retailLocation: batch.dispatchDestination || p.retailLocation,
      receivedDateTime: getNowDateTimeLocalValue(),
    }));
  };

  const runBatchLookup = async (rawId) => {
    const cleanId = String(rawId || searchBatchId).trim().toUpperCase();
    setSearchBatchId(cleanId);
    setLookupError('');
    setSubmitError('');
    setSubmitResult(null);
    setFoundBatch(null);

    if (!cleanId) {
      setLookupError('Enter a Batch ID or scan a QR code.');
      return;
    }

    setLookingUp(true);
    try {
      const batch = await lookupBatchById(cleanId);
      if (!batch) {
        setLookupError(`Batch "${cleanId}" was not found or is not assigned to your store.`);
        return;
      }
      selectBatchForReceipt(batch);
    } catch (err) {
      setLookupError(mapFirestoreError(err));
    } finally {
      setLookingUp(false);
    }
  };

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageProcessing(true);
    try {
      const { dataUrl, fileName } = await validateAndCompressImageFile(file);
      setForm((p) => ({
        ...p,
        supportingImageUrl: dataUrl,
        supportingImageName: fileName,
      }));
    } catch (err) {
      setErrors((p) => ({ ...p, supportingImage: err.message }));
    } finally {
      setImageProcessing(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!foundBatch) return;

    setSubmitError('');
    setSubmitResult(null);

    const validationErrors = validateRetailerReceiveForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await receiveBatchAsRetailer({
        batchId: foundBatch.batchId,
        retailerUid: currentUser.uid,
        retailerName: displayName,
        ...form,
      });
      setSubmitResult(res);
      const refreshed = await lookupBatchById(foundBatch.batchId);
      setFoundBatch(refreshed);
    } catch (err) {
      setSubmitError(mapFirestoreError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const expectedQty = foundBatch
    ? Number(
        foundBatch.distributorDispatchedQty ??
          foundBatch.distributorReceivedQty ??
          foundBatch.quantity
      )
    : 0;

  const qtyMismatchPreview =
    foundBatch &&
    form.receivedQuantity !== '' &&
    Number(form.receivedQuantity) > 0 &&
    Number(form.receivedQuantity) !== expectedQty;

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('retailer.navReceive')}</span>
          <h1 className="ot-f-page__title">{t('retailer.receiveTitle')}</h1>
          <p className="ot-f-page__sub">{t('retailer.receiveSub')}</p>
        </div>
      </div>

      {/* Pending Assigned Deliveries */}
      {pendingDeliveries.length > 0 && (
        <div className="ot-f-card">
          <strong style={{ display: 'block', color: 'var(--color-forest-900)', marginBottom: '0.75rem' }}>
            Incoming Shipments Assigned to You ({pendingDeliveries.length})
          </strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
            {pendingDeliveries.map((b) => (
              <button
                key={b.batchId}
                type="button"
                className="ot-f-activity__btn"
                style={{ cursor: 'pointer' }}
                onClick={() => selectBatchForReceipt(b)}
              >
                {b.batchId} — {b.cropName} ({b.distributorDispatchedQty ?? b.quantity} {b.unit})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search or Scan */}
      <div className="ot-f-card">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runBatchLookup();
          }}
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}
        >
          <div className="ot-f-search" style={{ flex: '1 1 260px' }}>
            <SearchIcon />
            <input
              type="text"
              placeholder="Enter Batch ID (e.g. ORG-2026-0001)"
              value={searchBatchId}
              onChange={(e) => setSearchBatchId(e.target.value.toUpperCase())}
            />
          </div>
          <Button type="submit" variant="primary" size="md" disabled={lookingUp}>
            {lookingUp ? 'Searching...' : 'Search Batch'}
          </Button>
          <Button
            type="button"
            variant="emerald"
            size="md"
            iconLeft={<QrCodeIcon />}
            onClick={() => setScannerOpen(true)}
          >
            Scan Batch QR
          </Button>
        </form>

        {lookupError && (
          <div className="ot-alert ot-alert--error" style={{ marginTop: '1rem' }} role="alert">
            {lookupError}
          </div>
        )}
      </div>

      {foundBatch && (
        <div className="ot-f-details-grid">
          {/* Distributor Dispatch Info */}
          <section className="ot-f-card" aria-label="Distributor dispatch details">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.65rem',
                marginBottom: '1rem',
              }}
            >
              <div>
                <span className="ot-f-batch-code">{foundBatch.batchId}</span>
                <h2
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: '1.35rem',
                    color: 'var(--color-forest-900)',
                    marginTop: '0.45rem',
                  }}
                >
                  {foundBatch.cropName} ({foundBatch.variety})
                </h2>
              </div>
              <StatusBadge status={foundBatch.status} />
            </div>

            <dl className="ot-f-details-dl">
              <div>
                <dt>Distributor</dt>
                <dd>{foundBatch.distributorName || 'Not specified'}</dd>
              </div>
              <div>
                <dt>Dispatched Quantity</dt>
                <dd>
                  {expectedQty} {foundBatch.unit}
                </dd>
              </div>
              <div>
                <dt>Original Farmer Quantity</dt>
                <dd>
                  {foundBatch.quantity} {foundBatch.unit}
                </dd>
              </div>
              <div>
                <dt>Transport Reference</dt>
                <dd>{foundBatch.dispatchTransportRef || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Destination</dt>
                <dd>{foundBatch.dispatchDestination || 'Not provided'}</dd>
              </div>
              <div>
                <dt>Origin Farm</dt>
                <dd>
                  {foundBatch.farmerName} ({foundBatch.farmLocation})
                </dd>
              </div>
            </dl>
          </section>

          {/* Retailer Receiving Form */}
          <section className="ot-f-card" aria-label="Retailer receiving form">
            <h2
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: '1.35rem',
                color: 'var(--color-forest-900)',
                marginBottom: '0.9rem',
              }}
            >
              Accept or Reject Delivery
            </h2>

            <form className="ot-f-form" onSubmit={handleSubmit} noValidate>
              {submitError && (
                <div className="ot-alert ot-alert--error" role="alert">
                  {submitError}
                </div>
              )}

              {submitResult && (
                <div className="ot-alert ot-alert--success" role="status">
                  Recorded <strong>{submitResult.stage}</strong> for {submitResult.batchId}!{' '}
                  {submitResult.hasDiscrepancy && (
                    <span>Discrepancy logged: {submitResult.discrepancyReason} </span>
                  )}
                  <Link to="/dashboard/retailer/stock">Manage Retail Stock →</Link>
                </div>
              )}

              {qtyMismatchPreview && (
                <div className="ot-alert ot-alert--warning" role="status">
                  <AlertShieldIcon style={{ width: '1rem', height: '1rem', display: 'inline', marginRight: '0.35rem' }} />
                  Received quantity differs from dispatched {expectedQty} {foundBatch.unit}. A
                  discrepancy record will be created automatically.
                </div>
              )}

              <div className="ot-field">
                <label htmlFor="rr-qty" className="ot-field__label">
                  {t('distributor.receivedQtyLabel')} ({tEnum('units', foundBatch.unit)})
                </label>
                <input
                  id="rr-qty"
                  type="number"
                  step="any"
                  value={form.receivedQuantity}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, receivedQuantity: e.target.value }));
                    setErrors((p) => ({ ...p, receivedQuantity: '' }));
                  }}
                  disabled={submitting}
                  className={`ot-field__input ${errors.receivedQuantity ? 'has-error' : ''}`}
                />
                {errors.receivedQuantity && (
                  <span className="ot-field__error">{errors.receivedQuantity}</span>
                )}
              </div>

              <div className="ot-field">
                <label htmlFor="rr-loc" className="ot-field__label">
                  {t('distributor.currentLocationLabel')}
                </label>
                <input
                  id="rr-loc"
                  type="text"
                  placeholder="e.g. FreshOrganics Market, Hyderabad"
                  value={form.retailLocation}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, retailLocation: e.target.value }));
                    setErrors((p) => ({ ...p, retailLocation: '' }));
                  }}
                  disabled={submitting}
                  className={`ot-field__input ${errors.retailLocation ? 'has-error' : ''}`}
                />
                {errors.retailLocation && (
                  <span className="ot-field__error">{errors.retailLocation}</span>
                )}
              </div>

              <div className="ot-field">
                <label htmlFor="rr-dt" className="ot-field__label">
                  {t('distributor.receivedDateTimeLabel')}
                </label>
                <input
                  id="rr-dt"
                  type="datetime-local"
                  value={form.receivedDateTime}
                  onChange={(e) => setForm((p) => ({ ...p, receivedDateTime: e.target.value }))}
                  disabled={submitting}
                  className="ot-field__input"
                />
              </div>

              <div className="ot-field">
                <span className="ot-field__label">
                  {t('distributor.acceptLabel')} / {t('distributor.rejectLabel')}
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                  <button
                    type="button"
                    className={`ot-role-option ${form.decision === 'accept' ? 'is-selected' : ''}`}
                    onClick={() => setForm((p) => ({ ...p, decision: 'accept' }))}
                  >
                    <strong>{t('distributor.acceptLabel')}</strong>
                  </button>
                  <button
                    type="button"
                    className={`ot-role-option ${form.decision === 'reject' ? 'is-selected' : ''}`}
                    onClick={() => setForm((p) => ({ ...p, decision: 'reject' }))}
                  >
                    <strong>{t('distributor.rejectLabel')}</strong>
                  </button>
                </div>
              </div>

              <div className="ot-field">
                <span className="ot-field__label">{t('distributor.supportingImageLabel')}</span>
                <div className="ot-f-upload">
                  <label htmlFor="rr-img" className="ot-f-upload__label" style={{ alignSelf: 'flex-start' }}>
                    <UploadIcon />
                    <span>
                      {imageProcessing ? t('common.loading') : t('distributor.supportingImageLabel')}
                    </span>
                  </label>
                  <input
                    id="rr-img"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={handleImageUpload}
                  />
                  {form.supportingImageUrl && (
                    <div className="ot-f-upload__preview">
                      <img src={form.supportingImageUrl} alt="Retail receipt evidence" />
                      <div className="ot-f-upload__meta">
                        <strong>{form.supportingImageName}</strong>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="ot-field">
                <label htmlFor="rr-notes" className="ot-field__label">
                  {t('farmer.notesLabel')}
                </label>
                <textarea
                  id="rr-notes"
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder={t('farmer.notesLabel')}
                  className="ot-f-textarea"
                />
              </div>

              <Button type="submit" variant="emerald" size="lg" disabled={submitting || imageProcessing}>
                {submitting
                  ? t('common.loading')
                  : form.decision === 'accept'
                    ? t('distributor.acceptLabel')
                    : t('distributor.rejectLabel')}
              </Button>
            </form>
          </section>
        </div>
      )}

      <BatchQrScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(batchId) => {
          setScannerOpen(false);
          runBatchLookup(batchId);
        }}
      />
    </div>
  );
}
