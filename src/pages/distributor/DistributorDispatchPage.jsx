import React, { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { AlertShieldIcon, UploadIcon } from '../../components/Icons';
import {
  dispatchBatchAsDistributor,
  getRetailerDirectory,
} from '../../services/supplyChainService';
import { mapFirestoreError } from '../../services/farmerService';
import { validateAndCompressImageFile } from '../../utils/farmerValidation';
import {
  getNowDateTimeLocalValue,
  validateDistributorDispatchForm,
} from '../../utils/supplyChainValidation';
import '../../components/auth/FormField.css';
import '../farmer/FarmerPages.css';

export function DistributorDispatchPage() {
  const { currentUser } = useAuth();
  const { t, tEnum, formatNumber } = useLanguage();
  const { batches, displayName } = useOutletContext();

  const dispatchableBatches = useMemo(
    () =>
      batches.filter(
        (b) =>
          b.status !== 'Rejected' &&
          Number(b.availableQtyForDispatch ?? 0) > 0 &&
          (b.supplyChainStage === 'Distributor Received' ||
            b.supplyChainStage === 'Batch Split')
      ),
    [batches]
  );

  const [retailers, setRetailers] = useState([]);
  const [retailersLoading, setRetailersLoading] = useState(true);

  const [form, setForm] = useState({
    batchId: '',
    dispatchedQuantity: '',
    dispatchLocation: '',
    destination: '',
    retailerId: '',
    dispatchDateTime: getNowDateTimeLocalValue(),
    transportRef: '',
    notes: '',
    supportingImageUrl: '',
    supportingImageName: '',
  });
  const [errors, setErrors] = useState({});
  const [imageProcessing, setImageProcessing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [dispatchResult, setDispatchResult] = useState(null);

  useEffect(() => {
    getRetailerDirectory()
      .then((list) => setRetailers(list))
      .catch(() => {})
      .finally(() => setRetailersLoading(false));
  }, []);

  const selectedBatch = useMemo(
    () => dispatchableBatches.find((b) => b.batchId === form.batchId) || null,
    [dispatchableBatches, form.batchId]
  );

  const availableQty = selectedBatch
    ? Number(selectedBatch.availableQtyForDispatch ?? selectedBatch.distributorReceivedQty)
    : null;

  const handleSelectBatch = (batchId) => {
    const found = dispatchableBatches.find((b) => b.batchId === batchId);
    setForm((prev) => ({
      ...prev,
      batchId,
      dispatchedQuantity: found
        ? String(found.availableQtyForDispatch ?? found.distributorReceivedQty ?? '')
        : '',
      dispatchLocation: found?.distributorLocation || prev.dispatchLocation,
      transportRef: found?.dispatchTransportRef || prev.transportRef,
    }));
    setErrors((p) => ({ ...p, batchId: '', dispatchedQuantity: '' }));
    setSubmitError('');
    setDispatchResult(null);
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
    setSubmitError('');
    setDispatchResult(null);

    const validationErrors = validateDistributorDispatchForm(form, availableQty);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const retailerObj = retailers.find((r) => r.uid === form.retailerId);

    setSubmitting(true);
    try {
      const res = await dispatchBatchAsDistributor({
        batchId: form.batchId,
        distributorUid: currentUser.uid,
        distributorName: displayName,
        dispatchedQuantity: form.dispatchedQuantity,
        dispatchLocation: form.dispatchLocation,
        destination: form.destination,
        retailerId: form.retailerId,
        retailerName: retailerObj?.fullName || 'Assigned Retailer',
        dispatchDateTime: form.dispatchDateTime,
        transportRef: form.transportRef,
        notes: form.notes,
        supportingImageUrl: form.supportingImageUrl,
        supportingImageName: form.supportingImageName,
      });

      setDispatchResult(res);
      setForm((prev) => ({
        ...prev,
        batchId: '',
        dispatchedQuantity: '',
        destination: '',
        notes: '',
        supportingImageUrl: '',
        supportingImageName: '',
      }));
    } catch (err) {
      setSubmitError(mapFirestoreError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const qtyVariancePreview =
    selectedBatch &&
    form.dispatchedQuantity !== '' &&
    Number(form.dispatchedQuantity) > 0 &&
    Number(form.dispatchedQuantity) < Number(availableQty);

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('distributor.overviewEyebrow')}</span>
          <h1 className="ot-f-page__title">{t('distributor.dispatchTitle')}</h1>
          <p className="ot-f-page__sub">{t('distributor.dispatchSub')}</p>
        </div>
      </div>

      <div className="ot-f-card">
        {dispatchResult && (
          <div className="ot-alert ot-alert--success" style={{ marginBottom: '1rem' }} role="status">
            {t('farmer.colBatchId')}: <strong>{dispatchResult.batchId}</strong> —{' '}
            {t('distributor.dispatchBtn')}{' '}
            {dispatchResult.hasDiscrepancy && (
              <span>({dispatchResult.discrepancyReason}) </span>
            )}
            <Link to={`/verify/${dispatchResult.batchId}`} target="_blank" rel="noopener noreferrer">
              {t('qr.openPublicVerify')} →
            </Link>
          </div>
        )}

        {dispatchableBatches.length === 0 ? (
          <div className="ot-f-empty">
            <h3>{t('distributor.noDispatchable')}</h3>
            <p>{t('distributor.dispatchSub')}</p>
            <Link to="/dashboard/distributor/receive" className="ot-f-activity__btn">
              {t('distributor.receiveBtn')} →
            </Link>
          </div>
        ) : (
          <form className="ot-f-form" onSubmit={handleSubmit} noValidate>
            {submitError && (
              <div className="ot-alert ot-alert--error" role="alert">
                {submitError}
              </div>
            )}

            {qtyVariancePreview && (
              <div className="ot-alert ot-alert--warning" role="status">
                <AlertShieldIcon style={{ width: '1rem', height: '1rem', display: 'inline', marginRight: '0.35rem' }} />
                {t('distributor.dispatchedQtyLabel')}: {formatNumber(form.dispatchedQuantity)}{' '}
                {tEnum('units', selectedBatch.unit)} &lt; {formatNumber(availableQty)}{' '}
                {tEnum('units', selectedBatch.unit)}.
              </div>
            )}

            <div className="ot-f-form-grid">
              <div className="ot-field ot-f-form-grid__full">
                <label htmlFor="dd-batch" className="ot-field__label">
                  {t('distributor.selectBatchLabel')}
                </label>
                <select
                  id="dd-batch"
                  value={form.batchId}
                  onChange={(e) => handleSelectBatch(e.target.value)}
                  disabled={submitting}
                  className={`ot-f-select ${errors.batchId ? 'has-error' : ''}`}
                >
                  <option value="">-- {t('distributor.selectBatchLabel')} --</option>
                  {dispatchableBatches.map((b) => (
                    <option key={b.batchId} value={b.batchId}>
                      {b.batchId} — {b.cropName} ({formatNumber(b.availableQtyForDispatch)}{' '}
                      {tEnum('units', b.unit)})
                    </option>
                  ))}
                </select>
                {errors.batchId && <span className="ot-field__error">{errors.batchId}</span>}
              </div>

              <div className="ot-field">
                <label htmlFor="dd-qty" className="ot-field__label">
                  {t('distributor.dispatchedQtyLabel')}{' '}
                  {selectedBatch ? `(${tEnum('units', selectedBatch.unit)})` : ''}
                </label>
                <input
                  id="dd-qty"
                  type="number"
                  step="any"
                  value={form.dispatchedQuantity}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, dispatchedQuantity: e.target.value }));
                    setErrors((p) => ({ ...p, dispatchedQuantity: '' }));
                  }}
                  disabled={submitting}
                  className={`ot-field__input ${errors.dispatchedQuantity ? 'has-error' : ''}`}
                />
                {errors.dispatchedQuantity && (
                  <span className="ot-field__error">{errors.dispatchedQuantity}</span>
                )}
              </div>

              <div className="ot-field">
                <label htmlFor="dd-dt" className="ot-field__label">
                  {t('distributor.dispatchDateTimeLabel')}
                </label>
                <input
                  id="dd-dt"
                  type="datetime-local"
                  value={form.dispatchDateTime}
                  onChange={(e) => setForm((p) => ({ ...p, dispatchDateTime: e.target.value }))}
                  disabled={submitting}
                  className={`ot-field__input ${errors.dispatchDateTime ? 'has-error' : ''}`}
                />
                {errors.dispatchDateTime && (
                  <span className="ot-field__error">{errors.dispatchDateTime}</span>
                )}
              </div>

              <div className="ot-field">
                <label htmlFor="dd-loc" className="ot-field__label">
                  {t('distributor.dispatchLocationLabel')}
                </label>
                <input
                  id="dd-loc"
                  type="text"
                  placeholder="e.g. Visakhapatnam Cold Hub"
                  value={form.dispatchLocation}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, dispatchLocation: e.target.value }));
                    setErrors((p) => ({ ...p, dispatchLocation: '' }));
                  }}
                  disabled={submitting}
                  className={`ot-field__input ${errors.dispatchLocation ? 'has-error' : ''}`}
                />
                {errors.dispatchLocation && (
                  <span className="ot-field__error">{errors.dispatchLocation}</span>
                )}
              </div>

              <div className="ot-field">
                <label htmlFor="dd-dest" className="ot-field__label">
                  {t('distributor.destinationLabel')}
                </label>
                <input
                  id="dd-dest"
                  type="text"
                  placeholder="e.g. FreshOrganics Retail Mart, Hyderabad"
                  value={form.destination}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, destination: e.target.value }));
                    setErrors((p) => ({ ...p, destination: '' }));
                  }}
                  disabled={submitting}
                  className={`ot-field__input ${errors.destination ? 'has-error' : ''}`}
                />
                {errors.destination && (
                  <span className="ot-field__error">{errors.destination}</span>
                )}
              </div>

              <div className="ot-field">
                <label htmlFor="dd-retailer" className="ot-field__label">
                  {t('distributor.retailerSelectLabel')}
                </label>
                {retailers.length > 0 ? (
                  <select
                    id="dd-retailer"
                    value={form.retailerId}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, retailerId: e.target.value }));
                      setErrors((p) => ({ ...p, retailerId: '' }));
                    }}
                    disabled={submitting}
                    className={`ot-f-select ${errors.retailerId ? 'has-error' : ''}`}
                  >
                    <option value="">-- {t('distributor.retailerSelectLabel')} --</option>
                    {retailers.map((r) => (
                      <option key={r.uid} value={r.uid}>
                        {r.fullName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="dd-retailer"
                    type="text"
                    placeholder={
                      retailersLoading
                        ? t('common.loading')
                        : t('distributor.retailerSelectLabel')
                    }
                    value={form.retailerId}
                    onChange={(e) => {
                      setForm((p) => ({ ...p, retailerId: e.target.value }));
                      setErrors((p) => ({ ...p, retailerId: '' }));
                    }}
                    className={`ot-field__input ${errors.retailerId ? 'has-error' : ''}`}
                  />
                )}
                {errors.retailerId && (
                  <span className="ot-field__error">{errors.retailerId}</span>
                )}
              </div>

              <div className="ot-field">
                <label htmlFor="dd-transport" className="ot-field__label">
                  {t('distributor.transportRefLabel')}
                </label>
                <input
                  id="dd-transport"
                  type="text"
                  placeholder="e.g. Truck AP-09-EV-9021"
                  value={form.transportRef}
                  onChange={(e) => {
                    setForm((p) => ({ ...p, transportRef: e.target.value }));
                    setErrors((p) => ({ ...p, transportRef: '' }));
                  }}
                  disabled={submitting}
                  className={`ot-field__input ${errors.transportRef ? 'has-error' : ''}`}
                />
                {errors.transportRef && (
                  <span className="ot-field__error">{errors.transportRef}</span>
                )}
              </div>

              <div className="ot-field ot-f-form-grid__full">
                <span className="ot-field__label">{t('distributor.supportingImageLabel')}</span>
                <div className="ot-f-upload">
                  <label htmlFor="dd-img" className="ot-f-upload__label" style={{ alignSelf: 'flex-start' }}>
                    <UploadIcon />
                    <span>
                      {imageProcessing ? t('common.loading') : t('distributor.supportingImageLabel')}
                    </span>
                  </label>
                  <input
                    id="dd-img"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={handleImageUpload}
                  />
                  {form.supportingImageUrl && (
                    <div className="ot-f-upload__preview">
                      <img src={form.supportingImageUrl} alt="Dispatch evidence" />
                      <div className="ot-f-upload__meta">
                        <strong>{form.supportingImageName}</strong>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="ot-field ot-f-form-grid__full">
                <label htmlFor="dd-notes" className="ot-field__label">
                  {t('farmer.notesLabel')}
                </label>
                <textarea
                  id="dd-notes"
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder={t('farmer.notesLabel')}
                  className="ot-f-textarea"
                />
              </div>
            </div>

            <div className="ot-f-form-actions">
              <Button type="submit" variant="emerald" size="md" disabled={submitting || imageProcessing}>
                {submitting ? t('common.loading') : t('distributor.submitDispatchBtn')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
