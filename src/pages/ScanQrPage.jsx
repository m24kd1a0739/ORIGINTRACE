import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { useLanguage } from '../context/LanguageContext';
import { Logo } from '../components/Logo';
import { Button } from '../components/Button';
import { LanguageSelector } from '../components/LanguageSelector';
import {
  AlertShieldIcon,
  ArrowLeftIcon,
  CameraIcon,
  QrCodeIcon,
  SearchIcon,
  UploadIcon,
} from '../components/Icons';
import { extractBatchIdFromQrPayload, isValidBatchId } from '../utils/qrUtils';
import './ScanQrPage.css';

const SCANNER_ELEMENT_ID = 'ot-qr-camera-reader';

export function ScanQrPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const scannerRef = useRef(null);
  const lastInvalidScanAtRef = useRef(0);

  const [mode, setMode] = useState('camera'); // 'camera' | 'upload'
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [uploadProcessing, setUploadProcessing] = useState(false);
  const [manualBatchId, setManualBatchId] = useState('');

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    if (!instance) {
      setCameraActive(false);
      return;
    }

    try {
      if (instance.isScanning) {
        await instance.stop();
      }
    } catch {
      // Ignore stop errors during unmount/cleanup
    }

    try {
      instance.clear();
    } catch {
      // Ignore clear errors
    }

    scannerRef.current = null;
    setCameraActive(false);
  }, []);

  const handleDecodedPayload = useCallback(
    async (decodedText) => {
      const batchId = extractBatchIdFromQrPayload(decodedText);
      if (batchId) {
        await stopCamera();
        navigate(`/verify/${encodeURIComponent(batchId)}`);
        return;
      }

      const now = Date.now();
      if (now - lastInvalidScanAtRef.current > 1800) {
        lastInvalidScanAtRef.current = now;
        setErrorMessage(t('qr.invalidQrError'));
      }
    },
    [navigate, stopCamera, t]
  );

  const startCamera = useCallback(async () => {
    setErrorMessage('');
    setCameraStarting(true);

    try {
      await stopCamera();

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          'Camera access is unavailable in this browser context. On mobile, use HTTPS or upload a QR image below.'
        );
      }

      const html5QrCode = new Html5Qrcode(SCANNER_ELEMENT_ID, { verbose: false });
      scannerRef.current = html5QrCode;

      const config = {
        fps: 10,
        qrbox: { width: 230, height: 230 },
        aspectRatio: 1,
      };

      try {
        await html5QrCode.start(
          { facingMode: 'environment' },
          config,
          (decodedText) => {
            handleDecodedPayload(decodedText);
          },
          () => {}
        );
      } catch {
        const cameras = await Html5Qrcode.getCameras();
        if (!cameras || cameras.length === 0) {
          throw new Error('No camera device found. Try uploading a QR code image instead.');
        }
        await html5QrCode.start(
          cameras[0].id,
          config,
          (decodedText) => {
            handleDecodedPayload(decodedText);
          },
          () => {}
        );
      }

      setCameraActive(true);
    } catch (err) {
      await stopCamera();
      const rawMsg = String(err?.message || err || '');
      if (rawMsg.toLowerCase().includes('permission') || rawMsg.toLowerCase().includes('notallowed')) {
        setErrorMessage(
          'Camera permission was denied. Allow camera access in browser settings or upload a QR image.'
        );
      } else {
        setErrorMessage(
          rawMsg || 'Unable to start camera scanner. You can upload a QR image instead.'
        );
      }
    } finally {
      setCameraStarting(false);
    }
  }, [handleDecodedPayload, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleModeSwitch = async (nextMode) => {
    setErrorMessage('');
    if (nextMode !== 'camera') {
      await stopCamera();
    }
    setMode(nextMode);
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorMessage('');
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setErrorMessage('Please upload a valid QR image file (PNG, JPG, or WebP).');
      return;
    }

    setUploadProcessing(true);
    const fileScanner = new Html5Qrcode('ot-qr-file-temp', { verbose: false });
    try {
      const decodedText = await fileScanner.scanFile(file, false);
      const batchId = extractBatchIdFromQrPayload(decodedText);
      if (!batchId) {
        setErrorMessage(t('qr.invalidQrError'));
        return;
      }
      navigate(`/verify/${encodeURIComponent(batchId)}`);
    } catch {
      setErrorMessage(
        'Could not detect a readable QR code in that image. Upload a clearer QR code photo.'
      );
    } finally {
      try {
        fileScanner.clear();
      } catch {
        // Ignore cleanup errors
      }
      setUploadProcessing(false);
      event.target.value = '';
    }
  };

  const handleManualLookup = (event) => {
    event.preventDefault();
    setErrorMessage('');
    const clean = manualBatchId.trim().toUpperCase();
    if (!isValidBatchId(clean)) {
      setErrorMessage(t('qr.invalidManualId'));
      return;
    }
    navigate(`/verify/${encodeURIComponent(clean)}`);
  };

  return (
    <div className="ot-scan-page">
      <header className="ot-scan-header">
        <div className="container ot-scan-header__inner">
          <Logo size="sm" showTagline />
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <LanguageSelector variant="compact" />
            <Link to="/" className="ot-scan-header__back">
              <ArrowLeftIcon />
              <span>{t('common.backToHome')}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="container ot-scan-main">
        <div className="ot-scan-card animate-fade-up">
          <div className="ot-scan-card__head">
            <span className="ot-scan-card__badge">
              <QrCodeIcon />
              <span>{t('qr.scannerBadge')}</span>
            </span>
            <h1>{t('qr.scannerTitle')}</h1>
            <p>{t('qr.scannerSub')}</p>
          </div>

          <div className="ot-scan-tabs" role="tablist" aria-label={t('qr.scannerTitle')}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'camera'}
              className={`ot-scan-tab ${mode === 'camera' ? 'is-active' : ''}`}
              onClick={() => handleModeSwitch('camera')}
            >
              <CameraIcon />
              <span>{t('qr.cameraTab')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'upload'}
              className={`ot-scan-tab ${mode === 'upload' ? 'is-active' : ''}`}
              onClick={() => handleModeSwitch('upload')}
            >
              <UploadIcon />
              <span>{t('qr.uploadTab')}</span>
            </button>
          </div>

          {errorMessage && (
            <div className="ot-scan-error" role="alert">
              <AlertShieldIcon />
              <span>{errorMessage}</span>
            </div>
          )}

          {mode === 'camera' ? (
            <div className="ot-scan-camera-box">
              <div
                id={SCANNER_ELEMENT_ID}
                className={`ot-scan-viewport ${cameraActive ? 'is-live' : ''}`}
              />

              {!cameraActive && (
                <div className="ot-scan-camera-placeholder">
                  <CameraIcon />
                  <p>{cameraStarting ? t('qr.startingCamera') : t('qr.cameraStoppedMsg')}</p>
                </div>
              )}

              <div className="ot-scan-camera-controls">
                {!cameraActive ? (
                  <Button
                    variant="emerald"
                    size="lg"
                    iconLeft={<CameraIcon />}
                    onClick={startCamera}
                    disabled={cameraStarting}
                  >
                    {cameraStarting ? t('qr.startingCamera') : t('qr.startCamera')}
                  </Button>
                ) : (
                  <Button variant="outline" size="md" onClick={stopCamera}>
                    {t('qr.stopCamera')}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="ot-scan-upload-box">
              <QrCodeIcon className="ot-scan-upload-box__icon" />
              <h2>{t('qr.uploadTab')}</h2>
              <p>{t('qr.cameraStoppedMsg')}</p>
              <label htmlFor="ot-qr-upload-input" className="ot-scan-upload-btn">
                <UploadIcon />
                <span>{uploadProcessing ? t('qr.uploadProcessing') : t('qr.uploadLabel')}</span>
              </label>
              <input
                id="ot-qr-upload-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={uploadProcessing}
                onChange={handleFileUpload}
              />
            </div>
          )}

          {/* Hidden element required by Html5Qrcode.scanFile */}
          <div id="ot-qr-file-temp" className="sr-only" />

          <form className="ot-scan-manual" onSubmit={handleManualLookup}>
            <label htmlFor="ot-manual-batch" className="ot-scan-manual__label">
              {t('qr.manualHeading')}
            </label>
            <div className="ot-scan-manual__row">
              <div className="ot-scan-manual__input-wrap">
                <SearchIcon />
                <input
                  id="ot-manual-batch"
                  type="text"
                  placeholder={t('qr.manualPlaceholder')}
                  value={manualBatchId}
                  onChange={(e) => setManualBatchId(e.target.value)}
                />
              </div>
              <Button type="submit" variant="primary" size="md">
                {t('qr.manualVerifyBtn')}
              </Button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
