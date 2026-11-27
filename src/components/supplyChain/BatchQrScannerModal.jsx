import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Button } from '../Button';
import { CameraIcon, CloseIcon, UploadIcon } from '../Icons';
import { extractBatchIdFromQrPayload } from '../../utils/qrUtils';
import './BatchQrScannerModal.css';

const MODAL_READER_ID = 'ot-inline-qr-reader';

export function BatchQrScannerModal({ isOpen, onClose, onDetected }) {
  const dialogRef = useRef(null);
  const scannerRef = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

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
      // Ignore cleanup stop errors
    }
    try {
      instance.clear();
    } catch {
      // Ignore clear errors
    }
    scannerRef.current = null;
    setCameraActive(false);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      setError('');
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      stopCamera();
      dialog.close();
    }
  }, [isOpen, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleClose = async () => {
    await stopCamera();
    onClose();
  };

  const handleStartCamera = async () => {
    setError('');
    setStarting(true);
    try {
      await stopCamera();
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera access is unavailable. Please upload a QR image instead.');
      }
      const instance = new Html5Qrcode(MODAL_READER_ID, { verbose: false });
      scannerRef.current = instance;
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 }, aspectRatio: 1 },
        async (decodedText) => {
          const batchId = extractBatchIdFromQrPayload(decodedText);
          if (batchId) {
            await stopCamera();
            onDetected(batchId);
          } else {
            setError('Scanned QR is not a valid ORIGINTRACE batch code.');
          }
        },
        () => {}
      );
      setCameraActive(true);
    } catch (err) {
      await stopCamera();
      setError(err?.message || 'Unable to access camera. Try uploading a QR image.');
    } finally {
      setStarting(false);
    }
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    const scanner = new Html5Qrcode('ot-inline-qr-file-temp', { verbose: false });
    try {
      const decoded = await scanner.scanFile(file, false);
      const batchId = extractBatchIdFromQrPayload(decoded);
      if (!batchId) {
        setError('Uploaded image does not contain an ORIGINTRACE Batch ID.');
        return;
      }
      await stopCamera();
      onDetected(batchId);
    } catch {
      setError('Could not read a QR code from that image.');
    } finally {
      try {
        scanner.clear();
      } catch {
        // Ignore
      }
      event.target.value = '';
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="ot-inline-qr-dialog"
      aria-labelledby="inline-qr-title"
      onCancel={handleClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) handleClose();
      }}
    >
      <div className="ot-inline-qr-dialog__card">
        <div className="ot-inline-qr-dialog__head">
          <div>
            <h2 id="inline-qr-title">Scan Batch QR Code</h2>
            <p>Scan with camera or upload a downloaded QR PNG image.</p>
          </div>
          <button
            type="button"
            className="ot-inline-qr-dialog__close"
            onClick={handleClose}
            aria-label="Close scanner"
          >
            <CloseIcon />
          </button>
        </div>

        {error && (
          <div className="ot-alert ot-alert--error" role="alert">
            {error}
          </div>
        )}

        <div className="ot-inline-qr-dialog__viewport-wrap">
          <div id={MODAL_READER_ID} className="ot-inline-qr-dialog__viewport" />
          {!cameraActive && (
            <p className="ot-inline-qr-dialog__hint">
              {starting ? 'Starting camera...' : 'Click Start Camera or upload a QR image below.'}
            </p>
          )}
        </div>

        <div id="ot-inline-qr-file-temp" className="sr-only" />

        <div className="ot-inline-qr-dialog__actions">
          {!cameraActive ? (
            <Button
              variant="emerald"
              size="md"
              iconLeft={<CameraIcon />}
              onClick={handleStartCamera}
              disabled={starting}
            >
              {starting ? 'Starting...' : 'Start Camera'}
            </Button>
          ) : (
            <Button variant="outline" size="md" onClick={stopCamera}>
              Stop Camera
            </Button>
          )}

          <label htmlFor="ot-inline-qr-upload" className="ot-inline-qr-dialog__upload">
            <UploadIcon />
            <span>Upload QR Image</span>
          </label>
          <input
            id="ot-inline-qr-upload"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={handleFileUpload}
          />
        </div>
      </div>
    </dialog>
  );
}
