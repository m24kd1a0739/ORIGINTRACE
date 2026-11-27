import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { QrCodeModal } from '../../components/farmer/QrCodeModal';
import { PlusCircleIcon, QrCodeIcon } from '../../components/Icons';
import { splitBatchAsDistributor } from '../../services/supplyChainService';
import { mapFirestoreError } from '../../services/farmerService';
import { validateBatchSplitForm } from '../../utils/supplyChainValidation';
import '../../components/auth/FormField.css';
import '../farmer/FarmerPages.css';

export function DistributorSplitPage() {
  const { currentUser } = useAuth();
  const { t, tEnum } = useLanguage();
  const { batches, displayName } = useOutletContext();

  const splittableBatches = useMemo(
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

  const [parentBatchId, setParentBatchId] = useState('');
  const [location, setLocation] = useState('');
  const [children, setChildren] = useState([
    { quantity: '', notes: '' },
    { quantity: '', notes: '' },
  ]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [createdChildren, setCreatedChildren] = useState([]);
  const [qrBatch, setQrBatch] = useState(null);

  const selectedParent = useMemo(
    () => splittableBatches.find((b) => b.batchId === parentBatchId) || null,
    [splittableBatches, parentBatchId]
  );

  const availableQty = selectedParent
    ? Number(selectedParent.availableQtyForDispatch ?? selectedParent.distributorReceivedQty)
    : 0;

  const totalEntered = children.reduce(
    (sum, item) => sum + (Number.isFinite(Number(item.quantity)) ? Number(item.quantity) : 0),
    0
  );

  const handleAddChildRow = () => {
    if (children.length >= 10) return;
    setChildren((prev) => [...prev, { quantity: '', notes: '' }]);
  };

  const handleRemoveChildRow = (idx) => {
    if (children.length <= 2) return;
    setChildren((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleChildChange = (idx, field, value) => {
    setChildren((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)));
    setErrors({});
    setSubmitError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    setCreatedChildren([]);

    if (!selectedParent) {
      setErrors({ general: 'Select a parent batch to split.' });
      return;
    }

    const validationErrors = validateBatchSplitForm(children, availableQty);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await splitBatchAsDistributor({
        parentBatchId: selectedParent.batchId,
        distributorUid: currentUser.uid,
        distributorName: displayName,
        children,
        location: location || selectedParent.distributorLocation || selectedParent.farmLocation,
      });

      setCreatedChildren(
        result.map((c) => ({
          ...c,
          cropName: selectedParent.cropName,
          variety: selectedParent.variety,
          unit: selectedParent.unit,
          farmingMethod: selectedParent.farmingMethod,
        }))
      );
      setParentBatchId('');
      setChildren([
        { quantity: '', notes: '' },
        { quantity: '', notes: '' },
      ]);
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
          <span className="ot-f-page__eyebrow">{t('distributor.navSplit')}</span>
          <h1 className="ot-f-page__title">{t('distributor.splitTitle')}</h1>
          <p className="ot-f-page__sub">{t('distributor.splitSub')}</p>
        </div>
      </div>

      <div className="ot-f-card">
        {createdChildren.length > 0 && (
          <div className="ot-alert ot-alert--success" style={{ marginBottom: '1rem' }} role="status">
            <strong>Batch split committed to Firestore!</strong> Generated child batches:
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.6rem' }}>
              {createdChildren.map((child) => (
                <button
                  key={child.childBatchId}
                  type="button"
                  className="ot-f-activity__btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}
                  onClick={() =>
                    setQrBatch({
                      batchId: child.childBatchId,
                      cropName: child.cropName,
                      variety: child.variety,
                      quantity: child.quantity,
                      unit: child.unit,
                      farmingMethod: child.farmingMethod,
                    })
                  }
                >
                  <QrCodeIcon style={{ width: '0.95rem', height: '0.95rem' }} />
                  <span>
                    {child.childBatchId} ({child.quantity} {child.unit})
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {splittableBatches.length === 0 ? (
          <div className="ot-f-empty">
            <h3>No splittable batches available</h3>
            <p>Accept a produce batch in Receive Produce first to split its available quantity.</p>
            <Link to="/dashboard/distributor/receive" className="ot-f-activity__btn">
              Go to Receive Produce →
            </Link>
          </div>
        ) : (
          <form className="ot-f-form" onSubmit={handleSubmit} noValidate>
            {(submitError || errors.general) && (
              <div className="ot-alert ot-alert--error" role="alert">
                {submitError || errors.general}
              </div>
            )}

            <div className="ot-f-form-grid">
              <div className="ot-field">
                <label htmlFor="sp-parent" className="ot-field__label">
                  {t('distributor.selectBatchLabel')}
                </label>
                <select
                  id="sp-parent"
                  value={parentBatchId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setParentBatchId(id);
                    const found = splittableBatches.find((b) => b.batchId === id);
                    if (found?.distributorLocation) setLocation(found.distributorLocation);
                    setErrors({});
                  }}
                  className="ot-f-select"
                >
                  <option value="">-- {t('distributor.selectBatchLabel')} --</option>
                  {splittableBatches.map((b) => (
                    <option key={b.batchId} value={b.batchId}>
                      {b.batchId} — {b.cropName} ({b.availableQtyForDispatch}{' '}
                      {tEnum('units', b.unit)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="ot-field">
                <label htmlFor="sp-loc" className="ot-field__label">
                  {t('distributor.currentLocationLabel')}
                </label>
                <input
                  id="sp-loc"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Visakhapatnam Packhouse"
                  className="ot-field__input"
                />
              </div>
            </div>

            {selectedParent && (
              <div className="ot-alert ot-alert--success">
                Available to split: <strong>{availableQty} {selectedParent.unit}</strong> • Planned
                split total: <strong>{totalEntered} {selectedParent.unit}</strong> • Remaining after
                split: <strong>{Math.max(0, availableQty - totalEntered)} {selectedParent.unit}</strong>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ color: 'var(--color-forest-900)' }}>{t('distributor.splitBtn')}</strong>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  iconLeft={<PlusCircleIcon />}
                  onClick={handleAddChildRow}
                  disabled={children.length >= 10}
                >
                  {t('distributor.addChildBtn')}
                </Button>
              </div>

              {children.map((child, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1.6fr auto',
                    gap: '0.75rem',
                    alignItems: 'start',
                    padding: '0.9rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-surface-soft)',
                  }}
                >
                  <div className="ot-field">
                    <label className="ot-field__label">
                      #{idx + 1} {t('farmer.colQuantity')}{' '}
                      {selectedParent ? `(${tEnum('units', selectedParent.unit)})` : ''}
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      placeholder="e.g. 60"
                      value={child.quantity}
                      onChange={(e) => handleChildChange(idx, 'quantity', e.target.value)}
                      className={`ot-field__input ${errors[`child_${idx}`] ? 'has-error' : ''}`}
                    />
                    {errors[`child_${idx}`] && (
                      <span className="ot-field__error">{errors[`child_${idx}`]}</span>
                    )}
                  </div>

                  <div className="ot-field">
                    <label className="ot-field__label">{t('farmer.notesLabel')}</label>
                    <input
                      type="text"
                      placeholder={t('farmer.notesLabel')}
                      value={child.notes}
                      onChange={(e) => handleChildChange(idx, 'notes', e.target.value)}
                      className="ot-field__input"
                    />
                  </div>

                  {children.length > 2 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveChildRow(idx)}
                      style={{ marginTop: '1.55rem' }}
                    >
                      {t('common.close')}
                    </Button>
                  )}
                </div>
              ))}
            </div>

            <div className="ot-f-form-actions">
              <Button type="submit" variant="emerald" size="md" disabled={submitting}>
                {submitting ? t('common.loading') : t('distributor.submitSplitBtn')}
              </Button>
            </div>
          </form>
        )}
      </div>

      <QrCodeModal batch={qrBatch} isOpen={Boolean(qrBatch)} onClose={() => setQrBatch(null)} />
    </div>
  );
}
