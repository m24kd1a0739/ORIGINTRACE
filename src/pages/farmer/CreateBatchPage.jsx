import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { UploadIcon } from '../../components/Icons';
import { createProduceBatch, mapFirestoreError } from '../../services/farmerService';
import {
  CROP_CATEGORIES,
  FARMING_METHODS,
  QUANTITY_UNITS,
  validateAndCompressImageFile,
  validateBatchForm,
} from '../../utils/farmerValidation';
import '../../components/auth/FormField.css';
import './FarmerPages.css';

export function CreateBatchPage() {
  const { currentUser, userProfile } = useAuth();
  const { t, tEnum } = useLanguage();
  const { farmProfile } = useOutletContext();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    cropName: '',
    cropCategory: CROP_CATEGORIES[0],
    variety: '',
    quantity: '',
    unit: 'kg',
    harvestDate: '',
    farmLocation: '',
    farmingMethod: 'Organic',
    certificationName: '',
    certificationId: '',
    cropImageUrl: '',
    cropImageName: '',
    notes: '',
  });
  const [errors, setErrors] = useState({});
  const [imageProcessing, setImageProcessing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [createdBatchId, setCreatedBatchId] = useState('');

  useEffect(() => {
    if (!farmProfile) return;
    setForm((prev) => ({
      ...prev,
      farmLocation:
        prev.farmLocation ||
        farmProfile.farmLocation ||
        [farmProfile.village, farmProfile.district, farmProfile.state].filter(Boolean).join(', '),
      farmingMethod: prev.farmingMethod || farmProfile.farmingMethod || 'Organic',
    }));
  }, [farmProfile]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
    setSubmitError('');
  };

  const handleImageChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrors((prev) => ({ ...prev, cropImage: '' }));
    setImageProcessing(true);
    try {
      const { dataUrl, fileName } = await validateAndCompressImageFile(file);
      setForm((prev) => ({
        ...prev,
        cropImageUrl: dataUrl,
        cropImageName: fileName,
      }));
    } catch (err) {
      setErrors((prev) => ({ ...prev, cropImage: err.message }));
    } finally {
      setImageProcessing(false);
    }
  };

  const handleRemoveImage = () => {
    setForm((prev) => ({ ...prev, cropImageUrl: '', cropImageName: '' }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setCreatedBatchId('');

    const validationErrors = validateBatchForm(form, { requireImage: true });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const farmerName =
        farmProfile?.fullName || userProfile?.fullName || currentUser?.displayName || 'Farmer';
      const batchId = await createProduceBatch({
        farmerUid: currentUser.uid,
        farmerName,
        farmName: farmProfile?.farmName || '',
        batchData: form,
      });

      setCreatedBatchId(batchId);
      setForm({
        cropName: '',
        cropCategory: CROP_CATEGORIES[0],
        variety: '',
        quantity: '',
        unit: 'kg',
        harvestDate: '',
        farmLocation: farmProfile?.farmLocation || '',
        farmingMethod: farmProfile?.farmingMethod || 'Organic',
        certificationName: '',
        certificationId: '',
        cropImageUrl: '',
        cropImageName: '',
        notes: '',
      });
      setErrors({});
    } catch (err) {
      setSubmitError(mapFirestoreError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('farmer.createEyebrow')}</span>
          <h1 className="ot-f-page__title">{t('farmer.createTitle')}</h1>
          <p className="ot-f-page__sub">{t('farmer.createSub')}</p>
        </div>
      </div>

      <div className="ot-f-card">
        <form className="ot-f-form" onSubmit={handleSubmit} noValidate>
          {submitError && (
            <div className="ot-alert ot-alert--error" role="alert">
              {submitError}
            </div>
          )}

          {createdBatchId && (
            <div className="ot-alert ot-alert--success" role="status">
              <strong>{t('farmer.createSuccessTitle')}</strong>{' '}
              {t('farmer.createSuccessDesc', { batchId: createdBatchId })}{' '}
              <Link to={`/dashboard/farmer/batches/${createdBatchId}`}>
                {t('farmer.viewDetailsBtn')} →
              </Link>
            </div>
          )}

          <div className="ot-f-form-grid">
            <div className="ot-field">
              <label htmlFor="cb-cropName" className="ot-field__label">
                {t('farmer.cropNameLabel')}
              </label>
              <input
                id="cb-cropName"
                type="text"
                value={form.cropName}
                onChange={(e) => updateField('cropName', e.target.value)}
                placeholder="Organic Tomato"
                disabled={submitting}
                className={`ot-field__input ${errors.cropName ? 'has-error' : ''}`}
              />
              {errors.cropName && <span className="ot-field__error">{errors.cropName}</span>}
            </div>

            <div className="ot-field">
              <label htmlFor="cb-category" className="ot-field__label">
                {t('farmer.cropCategoryLabel')}
              </label>
              <select
                id="cb-category"
                value={form.cropCategory}
                onChange={(e) => updateField('cropCategory', e.target.value)}
                disabled={submitting}
                className={`ot-f-select ${errors.cropCategory ? 'has-error' : ''}`}
              >
                {CROP_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {tEnum('cropCategories', cat)}
                  </option>
                ))}
              </select>
              {errors.cropCategory && (
                <span className="ot-field__error">{errors.cropCategory}</span>
              )}
            </div>

            <div className="ot-field">
              <label htmlFor="cb-variety" className="ot-field__label">
                {t('farmer.varietyLabel')}
              </label>
              <input
                id="cb-variety"
                type="text"
                value={form.variety}
                onChange={(e) => updateField('variety', e.target.value)}
                placeholder="Arka Rakshak"
                disabled={submitting}
                className={`ot-field__input ${errors.variety ? 'has-error' : ''}`}
              />
              {errors.variety && <span className="ot-field__error">{errors.variety}</span>}
            </div>

            <div className="ot-field">
              <label htmlFor="cb-quantity" className="ot-field__label">
                {t('farmer.quantityLabel')} &amp; {t('farmer.unitLabel')}
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 125px', gap: '0.55rem' }}>
                <input
                  id="cb-quantity"
                  type="number"
                  min="0.01"
                  step="any"
                  value={form.quantity}
                  onChange={(e) => updateField('quantity', e.target.value)}
                  placeholder="100"
                  disabled={submitting}
                  className={`ot-field__input ${errors.quantity ? 'has-error' : ''}`}
                />
                <select
                  aria-label={t('farmer.unitLabel')}
                  value={form.unit}
                  onChange={(e) => updateField('unit', e.target.value)}
                  disabled={submitting}
                  className={`ot-f-select ${errors.unit ? 'has-error' : ''}`}
                >
                  {QUANTITY_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {tEnum('units', u)}
                    </option>
                  ))}
                </select>
              </div>
              {errors.quantity && <span className="ot-field__error">{errors.quantity}</span>}
              {errors.unit && <span className="ot-field__error">{errors.unit}</span>}
            </div>

            <div className="ot-field">
              <label htmlFor="cb-harvestDate" className="ot-field__label">
                {t('farmer.harvestDateLabel')}
              </label>
              <input
                id="cb-harvestDate"
                type="date"
                value={form.harvestDate}
                onChange={(e) => updateField('harvestDate', e.target.value)}
                disabled={submitting}
                className={`ot-field__input ${errors.harvestDate ? 'has-error' : ''}`}
              />
              {errors.harvestDate && (
                <span className="ot-field__error">{errors.harvestDate}</span>
              )}
            </div>

            <div className="ot-field">
              <label htmlFor="cb-method" className="ot-field__label">
                {t('farmer.farmingMethodLabel')}
              </label>
              <select
                id="cb-method"
                value={form.farmingMethod}
                onChange={(e) => updateField('farmingMethod', e.target.value)}
                disabled={submitting}
                className={`ot-f-select ${errors.farmingMethod ? 'has-error' : ''}`}
              >
                {FARMING_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {tEnum('farmingMethods', m)}
                  </option>
                ))}
              </select>
              {errors.farmingMethod && (
                <span className="ot-field__error">{errors.farmingMethod}</span>
              )}
            </div>

            <div className="ot-field ot-f-form-grid__full">
              <label htmlFor="cb-location" className="ot-field__label">
                {t('farmer.farmLocationLabel')}
              </label>
              <input
                id="cb-location"
                type="text"
                value={form.farmLocation}
                onChange={(e) => updateField('farmLocation', e.target.value)}
                placeholder="Tekkali, Srikakulam, Andhra Pradesh"
                disabled={submitting}
                className={`ot-field__input ${errors.farmLocation ? 'has-error' : ''}`}
              />
              {errors.farmLocation && (
                <span className="ot-field__error">{errors.farmLocation}</span>
              )}
            </div>

            <div className="ot-field">
              <label htmlFor="cb-certName" className="ot-field__label">
                {t('farmer.certNameLabel')}
              </label>
              <input
                id="cb-certName"
                type="text"
                value={form.certificationName}
                onChange={(e) => updateField('certificationName', e.target.value)}
                placeholder="NPOP / India Organic"
                disabled={submitting}
                className={`ot-field__input ${errors.certificationName ? 'has-error' : ''}`}
              />
              {errors.certificationName && (
                <span className="ot-field__error">{errors.certificationName}</span>
              )}
            </div>

            <div className="ot-field">
              <label htmlFor="cb-certId" className="ot-field__label">
                {t('farmer.certIdLabel')}
              </label>
              <input
                id="cb-certId"
                type="text"
                value={form.certificationId}
                onChange={(e) => updateField('certificationId', e.target.value)}
                placeholder="ORG-CERT-2026-991"
                disabled={submitting}
                className={`ot-field__input ${errors.certificationId ? 'has-error' : ''}`}
              />
              {errors.certificationId && (
                <span className="ot-field__error">{errors.certificationId}</span>
              )}
            </div>

            <div className="ot-field ot-f-form-grid__full">
              <span className="ot-field__label">{t('farmer.cropImageLabel')}</span>
              <div className={`ot-f-upload ${errors.cropImage ? 'has-error' : ''}`}>
                <div className="ot-f-upload__row">
                  <div>
                    <label htmlFor="cb-cropImage" className="ot-f-upload__label">
                      <UploadIcon />
                      <span>
                        {imageProcessing ? t('farmer.processingImage') : t('farmer.chooseImageBtn')}
                      </span>
                    </label>
                    <input
                      id="cb-cropImage"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={submitting || imageProcessing}
                      onChange={handleImageChange}
                    />
                  </div>
                  <span className="ot-field__hint">JPG / PNG / WebP (max 5 MB)</span>
                </div>

                {form.cropImageUrl && (
                  <div className="ot-f-upload__preview">
                    <img src={form.cropImageUrl} alt={form.cropName || 'Crop preview'} />
                    <div className="ot-f-upload__meta">
                      <strong>{form.cropImageName || 'OK'}</strong>
                    </div>
                    <Button variant="outline" size="sm" onClick={handleRemoveImage}>
                      {t('farmer.removeImageBtn')}
                    </Button>
                  </div>
                )}
              </div>
              {errors.cropImage && <span className="ot-field__error">{errors.cropImage}</span>}
            </div>

            <div className="ot-field ot-f-form-grid__full">
              <label htmlFor="cb-notes" className="ot-field__label">
                {t('farmer.notesLabel')}
              </label>
              <textarea
                id="cb-notes"
                value={form.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                disabled={submitting}
                className={`ot-f-textarea ${errors.notes ? 'has-error' : ''}`}
              />
              {errors.notes && <span className="ot-field__error">{errors.notes}</span>}
            </div>
          </div>

          <div className="ot-f-form-actions">
            <Button
              variant="outline"
              size="md"
              onClick={() => navigate('/dashboard/farmer/batches')}
              disabled={submitting}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="emerald" size="md" disabled={submitting || imageProcessing}>
              {submitting ? t('farmer.submittingBatchBtn') : t('farmer.submitBatchBtn')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
