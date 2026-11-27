import React, { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { BatchQrScannerModal } from '../../components/supplyChain/BatchQrScannerModal';
import { StatusBadge } from '../../components/farmer/StatusBadge';
import { AlertShieldIcon, QrCodeIcon, SearchIcon, UploadIcon } from '../../components/Icons';
import {
  formatFirestoreDate,
  validateAndCompressImageFile,
} from '../../utils/farmerValidation';
import {
  getNowDateTimeLocalValue,
  validateDistributorReceiveForm,
} from '../../utils/supplyChainValidation';
import { lookupBatchById, receiveBatchAsDistributor } from '../../services/supplyChainService';
import { mapFirestoreError } from '../../services/farmerService';
import '../../components/auth/FormField.css';
import '../farmer/FarmerPages.css';

export function DistributorReceivePage() {
  const { currentUser } = useAuth();
  const { t, tEnum } = useLanguage();
  const { displayName } = useOutletContext();

  const [searchBatchId, setSearchBatchId] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [foundBatch, setFoundBatch] = useState(null);

  const [form, setForm] = useState({
    receivedQuantity: '',
    receivedDateTime: getNowDateTimeLocalValue(),
    location: '',
    transportDetails: '',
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

  const runBatchLookup = async (rawId) => {
    const cleanId = String(rawId || searchBatchId).trim().toUpperCase();
    setSearchBatchId(cleanId);
    setLookupError('');
    setSubmitError('');
    setSubmitResult(null);
    setFoundBatch(null);

    if (!cleanId) {
      setLookupError('Enter a Batch ID or scan a batch QR code.');
      return;
    }

    setLookingUp(true);
    try {
      const batch = await lookupBatchById(cleanId);
      if (!batch) {
        setLookupError(`No produce batch found with Batch ID "${cleanId}".`);
        return;
      }
      setFoundBatch(batch);
      setForm((prev) => ({
        ...prev,
        receivedQuantity: String(batch.quantity ?? ''),
        receivedDateTime: getNowDateTimeLocalValue(),
      }));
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
    setErrors((prev) => ({ ...prev, supportingImage: '' }));
    try {
      const { dataUrl, fileName } = await validateAndCompressImageFile(file);
      setForm((prev) => ({
        ...prev,
        supportingImageUrl: dataUrl,
        supportingImageName: fileName,
      }));
    } catch (err) {
      setErrors((prev) => ({ ...prev, supportingImage: err.message }));
    } finally {
      setImageProcessing(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!foundBatch) return;

    setSubmitError('');
    setSubmitResult(null);

    const validationErrors = validateDistributorReceiveForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const res = await receiveBatchAsDistributor({
        batchId: foundBatch.batchId,
        distributorUid: currentUser.uid,
        distributorName: displayName,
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

  const qtyMismatchPreview =
    foundBatch &&
    form.receivedQuantity !== '' &&
    Number(form.receivedQuantity) > 0 &&
    Number(form.receivedQuantity) !== Number(foundBatch.quantity);

  const alreadyClaimedByOther =
    foundBatch && foundBatch.distributorId && foundBatch.distributorId !== currentUser?.uid;

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('distributor.navReceive')}</span>
          <h1 className="ot-f-page__title">{t('distributor.receiveTitle')}</h1>
          <p className="ot-f-page__sub">{t('distributor.receiveSub')}</p>
        </div>
      </div>

      {/* Lookup Card */}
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
          {/* Original Farmer & Batch Info */}
          <section className="ot-f-card" aria-label="Original farmer batch information">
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

            {foundBatch.cropImageUrl && (
              <img
                src={foundBatch.cropImageUrl}
                alt={`${foundBatch.cropName} from farmer`}
                className="ot-f-details-photo"
                style={{ marginBottom: '1rem' }}
              />
            )}

            <dl className="ot-f-details-dl">
              <div>
                <dt>Farmer &amp; Farm</dt>
                <dd>
                  {foundBatch.farmerName}
                  {foundBatch.farmName ? ` (${foundBatch.farmName})` : ''}
                </dd>
              </div>
              <div>
                <dt>Farmer Location</dt>
                <dd>{foundBatch.farmLocation}</dd>
              </div>
              <div>
                <dt>Original Quantity</dt>
                <dd>
                  {foundBatch.quantity} {foundBatch.unit}
                </dd>
              </div>
              <div>
                <dt>Harvest Date</dt>
                <dd>{formatFirestoreDate(foundBatch.harvestDate)}</dd>
              </div>
              <div>
                <dt>Farming Method</dt>
                <dd>{foundBatch.farmingMethod}</dd>
              </div>
              <div>
                <dt>Current Stage</dt>
                <dd>{foundBatch.supplyChainStage || foundBatch.status}</dd>
              </div>
            </dl>
          </section>

          {/* Distributor Receiving Form */}
          <section className="ot-f-card" aria-label="Distributor receiving form">
            <h2
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: '1.35rem',
                color: 'var(--color-forest-900)',
                marginBottom: '0.9rem',
              }}
            >
              Record Delivery Receipt
            </h2>

            {alreadyClaimedByOther ? (
              <div className="ot-alert ot-alert--error" role="alert">
                This batch is already claimed by another distributor ({foundBatch.distributorName}).
              </div>
            ) : (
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
                      <span>
                        Discrepancy logged: {submitResult.discrepancyReason}{' '}
                      </span>
                    )}
                    <Link to="/dashboard/distributor/dispatch">Proceed to Dispatch →</Link>
                  </div>
                )}

                {qtyMismatchPreview && (
                  <div className="ot-alert ot-alert--warning" role="status">
                    <AlertShieldIcon style={{ width: '1rem', height: '1rem', display: 'inline', marginRight: '0.35rem' }} />
                    Quantity differs from farmer&apos;s {foundBatch.quantity} {foundBatch.unit}. A
                    discrepancy record will be saved automatically without altering the farmer&apos;s
                    original quantity.
                  </div>
                )}

                <div className="ot-field">
                  <label htmlFor="dr-qty" className="ot-field__label">
                    {t('distributor.receivedQtyLabel')} ({tEnum('units', foundBatch.unit)})
                  </label>
                  <input
                    id="dr-qty"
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
                  <label htmlFor="dr-dt" className="ot-field__label">
                    {t('distributor.receivedDateTimeLabel')}
                  </label>
                  <input
                    id="dr-dt"
                    type="datetime-local"
                    value={form.receivedDateTime}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, receivedDateTime: e.target.value }));
                      setErrors((p) => ({ ...p, receivedDateTime: '' }));
                    }}
                    disabled={submitting}
                    className={`ot-field__input ${errors.receivedDateTime ? 'has-error' : ''}`}
                  />
                  {errors.receivedDateTime && (
                    <span className="ot-field__error">{errors.receivedDateTime}</span>
                  )}
                </div>

                <div className="ot-field">
                  <label htmlFor="dr-loc" className="ot-field__label">
                    {t('distributor.currentLocationLabel')}
                  </label>
                  <input
                    id="dr-loc"
                    type="text"
                    placeholder="e.g. Visakhapatnam Cold Hub"
                    value={form.location}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, location: e.target.value }));
                      setErrors((p) => ({ ...p, location: '' }));
                    }}
                    disabled={submitting}
                    className={`ot-field__input ${errors.location ? 'has-error' : ''}`}
                  />
                  {errors.location && <span className="ot-field__error">{errors.location}</span>}
                </div>

                <div className="ot-field">
                  <label htmlFor="dr-transport" className="ot-field__label">
                    {t('distributor.transportDetailsLabel')}
                  </label>
                  <input
                    id="dr-transport"
                    type="text"
                    placeholder="e.g. Reefer Truck AP-31-TR-4421"
                    value={form.transportDetails}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, transportDetails: e.target.value }));
                      setErrors((p) => ({ ...p, transportDetails: '' }));
                    }}
                    disabled={submitting}
                    className={`ot-field__input ${errors.transportDetails ? 'has-error' : ''}`}
                  />
                  {errors.transportDetails && (
                    <span className="ot-field__error">{errors.transportDetails}</span>
                  )}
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
                    <label htmlFor="dr-img" className="ot-f-upload__label" style={{ alignSelf: 'flex-start' }}>
                      <UploadIcon />
                      <span>
                        {imageProcessing ? t('common.loading') : t('distributor.supportingImageLabel')}
                      </span>
                    </label>
                    <input
                      id="dr-img"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={handleImageUpload}
                    />
                    {form.supportingImageUrl && (
                      <div className="ot-f-upload__preview">
                        <img src={form.supportingImageUrl} alt="Receiving evidence" />
                        <div className="ot-f-upload__meta">
                          <strong>{form.supportingImageName}</strong>
                        </div>
                      </div>
                    )}
                  </div>
                  {errors.supportingImage && (
                    <span className="ot-field__error">{errors.supportingImage}</span>
                  )}
                </div>

                <div className="ot-field">
                  <label htmlFor="dr-notes" className="ot-field__label">
                    {t('farmer.notesLabel')}
                  </label>
                  <textarea
                    id="dr-notes"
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
            )}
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
