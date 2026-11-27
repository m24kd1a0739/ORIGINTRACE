import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../../components/Button';
import { LanguageSelector } from '../../components/LanguageSelector';
import { mapFirestoreError, saveFarmerProfile } from '../../services/farmerService';
import { FARMING_METHODS, validateFarmerProfileForm } from '../../utils/farmerValidation';
import '../../components/auth/FormField.css';
import './FarmerPages.css';

export function FarmerProfilePage() {
  const { currentUser, userProfile, refreshProfile } = useAuth();
  const { t, tEnum } = useLanguage();
  const { farmProfile, profileLoading, reloadFarmProfile } = useOutletContext();

  const [form, setForm] = useState({
    fullName: '',
    farmName: '',
    phone: '',
    village: '',
    district: '',
    state: '',
    farmLocation: '',
    farmingMethod: 'Organic',
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');

  useEffect(() => {
    setForm({
      fullName: farmProfile?.fullName || userProfile?.fullName || currentUser?.displayName || '',
      farmName: farmProfile?.farmName || '',
      phone: farmProfile?.phone || userProfile?.phone || '',
      village: farmProfile?.village || '',
      district: farmProfile?.district || '',
      state: farmProfile?.state || '',
      farmLocation: farmProfile?.farmLocation || '',
      farmingMethod: farmProfile?.farmingMethod || 'Organic',
    });
  }, [farmProfile, userProfile, currentUser]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
    setSaveError('');
    setSaveSuccess('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaveError('');
    setSaveSuccess('');

    const validationErrors = validateFarmerProfileForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSaving(true);
    try {
      await saveFarmerProfile(currentUser.uid, form);
      await Promise.all([reloadFarmProfile(), refreshProfile()]);
      setSaveSuccess(t('farmer.profileSaved'));
    } catch (err) {
      setSaveError(mapFirestoreError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('farmer.profileEyebrow')}</span>
          <h1 className="ot-f-page__title">{t('farmer.profileTitle')}</h1>
          <p className="ot-f-page__sub">{t('farmer.profileSub')}</p>
        </div>
      </div>

      {/* Dashboard Settings Language Selector */}
      <LanguageSelector variant="panel" />

      <div className="ot-f-card">
        {profileLoading ? (
          <p>{t('farmer.profileLoading')}</p>
        ) : (
          <form className="ot-f-form" onSubmit={handleSubmit} noValidate>
            {saveError && (
              <div className="ot-alert ot-alert--error" role="alert">
                {saveError}
              </div>
            )}

            {saveSuccess && (
              <div className="ot-alert ot-alert--success" role="status">
                {saveSuccess}
              </div>
            )}

            <div className="ot-f-form-grid">
              <div className="ot-field">
                <label htmlFor="fp-fullName" className="ot-field__label">
                  {t('auth.fullNameLabel')}
                </label>
                <input
                  id="fp-fullName"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  disabled={saving}
                  className={`ot-field__input ${errors.fullName ? 'has-error' : ''}`}
                />
                {errors.fullName && <span className="ot-field__error">{errors.fullName}</span>}
              </div>

              <div className="ot-field">
                <label htmlFor="fp-farmName" className="ot-field__label">
                  {t('farmer.farmNameLabel')}
                </label>
                <input
                  id="fp-farmName"
                  type="text"
                  value={form.farmName}
                  onChange={(e) => updateField('farmName', e.target.value)}
                  placeholder="GreenValley Organic Estates"
                  disabled={saving}
                  className={`ot-field__input ${errors.farmName ? 'has-error' : ''}`}
                />
                {errors.farmName && <span className="ot-field__error">{errors.farmName}</span>}
              </div>

              <div className="ot-field">
                <label htmlFor="fp-phone" className="ot-field__label">
                  {t('auth.phoneLabel')}
                </label>
                <input
                  id="fp-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+91 98765 43210"
                  disabled={saving}
                  className={`ot-field__input ${errors.phone ? 'has-error' : ''}`}
                />
                {errors.phone && <span className="ot-field__error">{errors.phone}</span>}
              </div>

              <div className="ot-field">
                <label htmlFor="fp-method" className="ot-field__label">
                  {t('farmer.farmingMethodLabel')}
                </label>
                <select
                  id="fp-method"
                  value={form.farmingMethod}
                  onChange={(e) => updateField('farmingMethod', e.target.value)}
                  disabled={saving}
                  className={`ot-f-select ${errors.farmingMethod ? 'has-error' : ''}`}
                >
                  {FARMING_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {tEnum('farmingMethods', method)}
                    </option>
                  ))}
                </select>
                {errors.farmingMethod && (
                  <span className="ot-field__error">{errors.farmingMethod}</span>
                )}
              </div>

              <div className="ot-field">
                <label htmlFor="fp-village" className="ot-field__label">
                  {t('farmer.villageLabel')}
                </label>
                <input
                  id="fp-village"
                  type="text"
                  value={form.village}
                  onChange={(e) => updateField('village', e.target.value)}
                  placeholder="Tekkali"
                  disabled={saving}
                  className={`ot-field__input ${errors.village ? 'has-error' : ''}`}
                />
                {errors.village && <span className="ot-field__error">{errors.village}</span>}
              </div>

              <div className="ot-field">
                <label htmlFor="fp-district" className="ot-field__label">
                  {t('farmer.districtLabel')}
                </label>
                <input
                  id="fp-district"
                  type="text"
                  value={form.district}
                  onChange={(e) => updateField('district', e.target.value)}
                  placeholder="Srikakulam"
                  disabled={saving}
                  className={`ot-field__input ${errors.district ? 'has-error' : ''}`}
                />
                {errors.district && <span className="ot-field__error">{errors.district}</span>}
              </div>

              <div className="ot-field">
                <label htmlFor="fp-state" className="ot-field__label">
                  {t('farmer.stateLabel')}
                </label>
                <input
                  id="fp-state"
                  type="text"
                  value={form.state}
                  onChange={(e) => updateField('state', e.target.value)}
                  placeholder="Andhra Pradesh"
                  disabled={saving}
                  className={`ot-field__input ${errors.state ? 'has-error' : ''}`}
                />
                {errors.state && <span className="ot-field__error">{errors.state}</span>}
              </div>

              <div className="ot-field">
                <label htmlFor="fp-location" className="ot-field__label">
                  {t('farmer.farmLocationLabel')}
                </label>
                <input
                  id="fp-location"
                  type="text"
                  value={form.farmLocation}
                  onChange={(e) => updateField('farmLocation', e.target.value)}
                  placeholder="Plot 14, Tekkali, Andhra Pradesh"
                  disabled={saving}
                  className={`ot-field__input ${errors.farmLocation ? 'has-error' : ''}`}
                />
                {errors.farmLocation && (
                  <span className="ot-field__error">{errors.farmLocation}</span>
                )}
              </div>
            </div>

            <div className="ot-f-form-actions">
              <Button type="submit" variant="emerald" size="md" disabled={saving}>
                {saving ? t('farmer.savingProfileBtn') : t('farmer.saveProfileBtn')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
