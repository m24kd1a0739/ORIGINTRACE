import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { StatusBadge } from '../../components/farmer/StatusBadge';
import { QrCodeModal } from '../../components/farmer/QrCodeModal';
import { SupplyChainDetailsPanel } from '../../components/supplyChain/SupplyChainDetailsPanel';
import { ArrowLeftIcon, EditIcon, QrCodeIcon, UploadIcon } from '../../components/Icons';
import {
  getBatchById,
  getBatchHistory,
  mapFirestoreError,
  updateFarmerBatch,
} from '../../services/farmerService';
import {
  getBatchDiscrepancies,
  getBatchFullTimeline,
  getBatchRelationships,
} from '../../services/supplyChainService';
import {
  BATCH_STATUSES,
  CROP_CATEGORIES,
  FARMING_METHODS,
  QUANTITY_UNITS,
  formatFirestoreDate,
  validateAndCompressImageFile,
  validateBatchForm,
} from '../../utils/farmerValidation';
import '../../components/auth/FormField.css';
import './FarmerPages.css';

export function BatchDetailsPage() {
  const { batchId } = useParams();
  const { currentUser, userProfile } = useAuth();
  const { t, tEnum, formatDate, formatNumber } = useLanguage();

  const [batch, setBatch] = useState(null);
  const [history, setHistory] = useState([]);
  const [supplyEvents, setSupplyEvents] = useState([]);
  const [discrepancies, setDiscrepancies] = useState([]);
  const [relationships, setRelationships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [imageProcessing, setImageProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [qrOpen, setQrOpen] = useState(false);

  const loadBatchData = useCallback(async () => {
    if (!batchId) return;
    setLoading(true);
    setLoadError('');
    try {
      const [batchData, historyData, eventsData, discData, relData] = await Promise.all([
        getBatchById(batchId),
        getBatchHistory(batchId),
        getBatchFullTimeline(batchId).catch(() => []),
        getBatchDiscrepancies(batchId).catch(() => []),
        getBatchRelationships(batchId).catch(() => []),
      ]);

      if (!batchData) {
        setLoadError(`Produce batch "${batchId}" was not found.`);
        setBatch(null);
        return;
      }

      if (batchData.farmerId !== currentUser?.uid) {
        setLoadError('You do not have permission to view this produce batch.');
        setBatch(null);
        return;
      }

      setBatch(batchData);
      setHistory(historyData);
      setSupplyEvents(eventsData);
      setDiscrepancies(discData);
      setRelationships(relData);
      setForm({
        cropName: batchData.cropName || '',
        cropCategory: batchData.cropCategory || CROP_CATEGORIES[0],
        variety: batchData.variety || '',
        quantity: batchData.quantity ?? '',
        unit: batchData.unit || 'kg',
        harvestDate: batchData.harvestDate || '',
        farmLocation: batchData.farmLocation || '',
        farmingMethod: batchData.farmingMethod || 'Organic',
        certificationName: batchData.certificationName || '',
        certificationId: batchData.certificationId || '',
        cropImageUrl: batchData.cropImageUrl || '',
        cropImageName: batchData.cropImageName || '',
        notes: batchData.notes || '',
        status: batchData.status || 'Pending',
      });
    } catch (err) {
      setLoadError(mapFirestoreError(err));
    } finally {
      setLoading(false);
    }
  }, [batchId, currentUser?.uid]);

  useEffect(() => {
    loadBatchData();
  }, [loadBatchData]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
    setSaveError('');
    setSaveMessage('');
  };

  const handleImageChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageProcessing(true);
    setErrors((prev) => ({ ...prev, cropImage: '' }));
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

  const handleSaveChanges = async (event) => {
    event.preventDefault();
    setSaveError('');
    setSaveMessage('');

    const validationErrors = validateBatchForm(form, { requireImage: false });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSaving(true);
    try {
      await updateFarmerBatch({
        batchId: batch.batchId,
        farmerUid: currentUser.uid,
        farmerName: userProfile?.fullName || batch.farmerName,
        previousStatus: batch.status,
        updates: form,
      });
      await loadBatchData();
      setEditing(false);
      setSaveMessage('Batch updated and recorded in batch history.');
    } catch (err) {
      setSaveError(mapFirestoreError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="ot-f-card">
        <p>{t('farmer.loadingBatches')}</p>
      </div>
    );
  }

  if (loadError || !batch) {
    return (
      <div className="ot-f-page">
        <div className="ot-alert ot-alert--error" role="alert">
          {loadError || t('farmer.batchNotFound')}
        </div>
        <div>
          <Link to="/dashboard/farmer/batches" className="ot-f-activity__btn">
            ← {t('farmer.backToBatches')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <Link
            to="/dashboard/farmer/batches"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.84rem',
              fontWeight: 700,
              color: 'var(--color-emerald-600)',
              marginBottom: '0.5rem',
            }}
          >
            <ArrowLeftIcon style={{ width: '1rem', height: '1rem' }} />
            <span>{t('farmer.backToBatches')}</span>
          </Link>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
            <h1 className="ot-f-page__title">{batch.cropName}</h1>
            <span className="ot-f-batch-code">{batch.batchId}</span>
            <StatusBadge status={batch.status} />
          </div>
          <p className="ot-f-page__sub">
            {batch.variety} • {tEnum('cropCategories', batch.cropCategory)} •{' '}
            {formatDate(batch.createdAt, true)}
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
          <Button
            variant="emerald"
            size="md"
            iconLeft={<QrCodeIcon />}
            onClick={() => setQrOpen(true)}
          >
            {t('farmer.viewQrBtn')}
          </Button>
          <Button
            variant={editing ? 'outline' : 'primary'}
            size="md"
            iconLeft={<EditIcon />}
            onClick={() => {
              setEditing((prev) => !prev);
              setSaveError('');
              setSaveMessage('');
            }}
          >
            {editing ? t('common.cancel') : t('farmer.updateBatchTitle')}
          </Button>
        </div>
      </div>

      {saveMessage && (
        <div className="ot-alert ot-alert--success" role="status">
          {saveMessage}
        </div>
      )}

      {saveError && (
        <div className="ot-alert ot-alert--error" role="alert">
          {saveError}
        </div>
      )}

      <div className="ot-f-details-grid">
        <section className="ot-f-card">
          {editing && form ? (
            <form className="ot-f-form" onSubmit={handleSaveChanges} noValidate>
              <div className="ot-f-form-grid">
                <div className="ot-field">
                  <label htmlFor="ed-cropName" className="ot-field__label">
                    Crop Name
                  </label>
                  <input
                    id="ed-cropName"
                    type="text"
                    value={form.cropName}
                    onChange={(e) => updateField('cropName', e.target.value)}
                    disabled={saving}
                    className={`ot-field__input ${errors.cropName ? 'has-error' : ''}`}
                  />
                  {errors.cropName && <span className="ot-field__error">{errors.cropName}</span>}
                </div>

                <div className="ot-field">
                  <label htmlFor="ed-category" className="ot-field__label">
                    Crop Category
                  </label>
                  <select
                    id="ed-category"
                    value={form.cropCategory}
                    onChange={(e) => updateField('cropCategory', e.target.value)}
                    disabled={saving}
                    className="ot-f-select"
                  >
                    {CROP_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ot-field">
                  <label htmlFor="ed-variety" className="ot-field__label">
                    Produce Variety
                  </label>
                  <input
                    id="ed-variety"
                    type="text"
                    value={form.variety}
                    onChange={(e) => updateField('variety', e.target.value)}
                    disabled={saving}
                    className={`ot-field__input ${errors.variety ? 'has-error' : ''}`}
                  />
                  {errors.variety && <span className="ot-field__error">{errors.variety}</span>}
                </div>

                <div className="ot-field">
                  <label htmlFor="ed-status" className="ot-field__label">
                    Batch Status
                  </label>
                  <select
                    id="ed-status"
                    value={form.status}
                    onChange={(e) => updateField('status', e.target.value)}
                    disabled={saving}
                    className="ot-f-select"
                  >
                    {BATCH_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ot-field">
                  <label htmlFor="ed-quantity" className="ot-field__label">
                    Quantity &amp; Unit
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 115px', gap: '0.5rem' }}>
                    <input
                      id="ed-quantity"
                      type="number"
                      step="any"
                      value={form.quantity}
                      onChange={(e) => updateField('quantity', e.target.value)}
                      disabled={saving}
                      className={`ot-field__input ${errors.quantity ? 'has-error' : ''}`}
                    />
                    <select
                      aria-label="Quantity unit"
                      value={form.unit}
                      onChange={(e) => updateField('unit', e.target.value)}
                      disabled={saving}
                      className="ot-f-select"
                    >
                      {QUANTITY_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  {errors.quantity && <span className="ot-field__error">{errors.quantity}</span>}
                </div>

                <div className="ot-field">
                  <label htmlFor="ed-harvestDate" className="ot-field__label">
                    Harvest Date
                  </label>
                  <input
                    id="ed-harvestDate"
                    type="date"
                    value={form.harvestDate}
                    onChange={(e) => updateField('harvestDate', e.target.value)}
                    disabled={saving}
                    className={`ot-field__input ${errors.harvestDate ? 'has-error' : ''}`}
                  />
                  {errors.harvestDate && (
                    <span className="ot-field__error">{errors.harvestDate}</span>
                  )}
                </div>

                <div className="ot-field">
                  <label htmlFor="ed-method" className="ot-field__label">
                    Farming Method
                  </label>
                  <select
                    id="ed-method"
                    value={form.farmingMethod}
                    onChange={(e) => updateField('farmingMethod', e.target.value)}
                    disabled={saving}
                    className="ot-f-select"
                  >
                    {FARMING_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ot-field">
                  <label htmlFor="ed-location" className="ot-field__label">
                    Farm Location
                  </label>
                  <input
                    id="ed-location"
                    type="text"
                    value={form.farmLocation}
                    onChange={(e) => updateField('farmLocation', e.target.value)}
                    disabled={saving}
                    className={`ot-field__input ${errors.farmLocation ? 'has-error' : ''}`}
                  />
                  {errors.farmLocation && (
                    <span className="ot-field__error">{errors.farmLocation}</span>
                  )}
                </div>

                <div className="ot-field">
                  <label htmlFor="ed-certName" className="ot-field__label">
                    Certification Name
                  </label>
                  <input
                    id="ed-certName"
                    type="text"
                    value={form.certificationName}
                    onChange={(e) => updateField('certificationName', e.target.value)}
                    disabled={saving}
                    className="ot-field__input"
                  />
                </div>

                <div className="ot-field">
                  <label htmlFor="ed-certId" className="ot-field__label">
                    Certification ID
                  </label>
                  <input
                    id="ed-certId"
                    type="text"
                    value={form.certificationId}
                    onChange={(e) => updateField('certificationId', e.target.value)}
                    disabled={saving}
                    className="ot-field__input"
                  />
                </div>

                <div className="ot-field ot-f-form-grid__full">
                  <span className="ot-field__label">Replace Crop Image (Optional)</span>
                  <div className="ot-f-upload">
                    <div className="ot-f-upload__row">
                      <label htmlFor="ed-cropImage" className="ot-f-upload__label">
                        <UploadIcon />
                        <span>{imageProcessing ? 'Processing...' : 'Upload New Photo'}</span>
                      </label>
                      <input
                        id="ed-cropImage"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={saving || imageProcessing}
                        onChange={handleImageChange}
                      />
                    </div>
                    {form.cropImageUrl && (
                      <div className="ot-f-upload__preview">
                        <img src={form.cropImageUrl} alt="Crop preview" />
                        <div className="ot-f-upload__meta">
                          <strong>{form.cropImageName || 'Saved crop photo'}</strong>
                        </div>
                      </div>
                    )}
                  </div>
                  {errors.cropImage && <span className="ot-field__error">{errors.cropImage}</span>}
                </div>

                <div className="ot-field ot-f-form-grid__full">
                  <label htmlFor="ed-notes" className="ot-field__label">
                    Additional Notes
                  </label>
                  <textarea
                    id="ed-notes"
                    value={form.notes}
                    onChange={(e) => updateField('notes', e.target.value)}
                    disabled={saving}
                    className="ot-f-textarea"
                  />
                </div>
              </div>

              <div className="ot-f-form-actions">
                <Button type="submit" variant="emerald" size="md" disabled={saving || imageProcessing}>
                  {saving ? 'Saving Changes...' : 'Save Batch Updates'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="ot-f-details-hero">
              {batch.cropImageUrl && (
                <img
                  src={batch.cropImageUrl}
                  alt={`${batch.cropName} harvest batch`}
                  className="ot-f-details-photo"
                />
              )}

              <dl className="ot-f-details-dl">
                <div>
                  <dt>{t('farmer.colBatchId')}</dt>
                  <dd>{batch.batchId}</dd>
                </div>
                <div>
                  <dt>{t('enums.roles.Farmer')} / {t('farmer.farmNameLabel')}</dt>
                  <dd>
                    {batch.farmerName}
                    {batch.farmName ? ` (${batch.farmName})` : ''}
                  </dd>
                </div>
                <div>
                  <dt>{t('farmer.cropNameLabel')} &amp; {t('farmer.varietyLabel')}</dt>
                  <dd>
                    {batch.cropName} — {batch.variety}
                  </dd>
                </div>
                <div>
                  <dt>{t('farmer.cropCategoryLabel')}</dt>
                  <dd>{tEnum('cropCategories', batch.cropCategory)}</dd>
                </div>
                <div>
                  <dt>{t('farmer.quantityLabel')}</dt>
                  <dd>
                    {formatNumber(batch.quantity)} {tEnum('units', batch.unit)}
                  </dd>
                </div>
                <div>
                  <dt>{t('farmer.harvestDateLabel')}</dt>
                  <dd>{formatDate(batch.harvestDate)}</dd>
                </div>
                <div>
                  <dt>{t('farmer.farmingMethodLabel')}</dt>
                  <dd>{tEnum('farmingMethods', batch.farmingMethod)}</dd>
                </div>
                <div>
                  <dt>{t('farmer.farmLocationLabel')}</dt>
                  <dd>{batch.farmLocation}</dd>
                </div>
                <div>
                  <dt>{t('verify.certNameLabel')}</dt>
                  <dd>{batch.certificationName || t('common.notSpecified')}</dd>
                </div>
                <div>
                  <dt>{t('verify.certIdLabel')}</dt>
                  <dd>{batch.certificationId || t('common.notSpecified')}</dd>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <dt>{t('farmer.notesLabel')}</dt>
                  <dd>{batch.notes || t('common.notProvided')}</dd>
                </div>
              </dl>
            </div>
          )}
        </section>

        <section className="ot-f-card" aria-label={t('farmer.lifecycleTimeline')}>
          <div style={{ marginBottom: '1rem' }}>
            <h2
              style={{
                fontFamily: 'var(--font-serif)',
                fontSize: '1.3rem',
                color: 'var(--color-forest-900)',
              }}
            >
              {t('farmer.lifecycleTimeline')}
            </h2>
          </div>

          {history.length === 0 ? (
            <p style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>
              {t('supplyChain.emptyTimeline')}
            </p>
          ) : (
            <ol className="ot-f-timeline">
              {history.map((entry) => (
                <li key={entry.id} className="ot-f-timeline__item">
                  <div className="ot-f-timeline__head">
                    <strong>{tEnum('stages', entry.action)}</strong>
                    <StatusBadge status={entry.status} />
                  </div>
                  <p className="ot-f-timeline__desc">{entry.details}</p>
                  <span className="ot-f-timeline__foot">
                    {entry.actorName} ({tEnum('roles', entry.actorRole)}) •{' '}
                    {formatDate(entry.createdAt, true)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {supplyEvents.length > 0 && (
        <SupplyChainDetailsPanel
          batch={batch}
          events={supplyEvents}
          discrepancies={discrepancies}
          relationships={relationships}
        />
      )}

      <QrCodeModal batch={batch} isOpen={qrOpen} onClose={() => setQrOpen(false)} />
    </div>
  );
}
