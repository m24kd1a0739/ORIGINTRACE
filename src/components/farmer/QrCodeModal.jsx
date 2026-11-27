import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { Button } from '../Button';
import {
  CheckCircleIcon,
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  PrinterIcon,
} from '../Icons';
import {
  downloadLabeledQrPng,
  generateQrDataUrl,
  getVerificationUrl,
} from '../../utils/qrUtils';
import { ensurePublicVerificationSynced } from '../../services/farmerService';
import './QrCodeModal.css';

export function QrCodeModal({ batch, isOpen, onClose }) {
  const { t, tEnum, formatNumber } = useLanguage();
  const dialogRef = useRef(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [loadingQr, setLoadingQr] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const verificationUrl = batch?.batchId ? getVerificationUrl(batch.batchId) : '';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !batch?.batchId) return;

    let cancelled = false;
    setLoadingQr(true);
    setError('');
    setCopied(false);

    Promise.all([
      generateQrDataUrl(verificationUrl, 512),
      ensurePublicVerificationSynced(batch).catch(() => null),
    ])
      .then(([dataUrl]) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Unable to generate QR code.');
      })
      .finally(() => {
        if (!cancelled) setLoadingQr(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, batch, verificationUrl]);

  const handleBackdropClick = (event) => {
    if (event.target === dialogRef.current) {
      onClose();
    }
  };

  const handleDownload = async () => {
    if (!batch?.batchId) return;
    setDownloading(true);
    setError('');
    try {
      await downloadLabeledQrPng({
        batchId: batch.batchId,
        cropName: `${batch.cropName}${batch.variety ? ` (${batch.variety})` : ''}`,
        verificationUrl,
      });
    } catch (err) {
      setError(err?.message || 'Failed to download QR code PNG.');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(verificationUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError(t('qr.copyError'));
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <dialog
      ref={dialogRef}
      className="ot-qr-dialog"
      aria-labelledby="qr-modal-title"
      onCancel={onClose}
      onClick={handleBackdropClick}
    >
      {batch && (
        <div className="ot-qr-dialog__card">
          <div className="ot-qr-dialog__top ot-no-print">
            <div>
              <span className="ot-qr-dialog__eyebrow">{t('qr.modalEyebrow')}</span>
              <h2 id="qr-modal-title" className="ot-qr-dialog__title">
                {batch.cropName} ({batch.variety})
              </h2>
            </div>
            <button
              type="button"
              className="ot-qr-dialog__close"
              onClick={onClose}
              aria-label={t('common.close')}
            >
              <CloseIcon />
            </button>
          </div>

          {error && (
            <div className="ot-alert ot-alert--error ot-no-print" role="alert">
              {error}
            </div>
          )}

          {/* Printable QR Label Area */}
          <div className="ot-qr-print-sheet">
            <div className="ot-qr-print-sheet__brand">
              <strong>{t('common.brandName')}</strong>
              <span>{t('common.tagline')}</span>
            </div>

            <div className="ot-qr-print-sheet__box">
              {loadingQr ? (
                <div className="ot-qr-print-sheet__loading">{t('qr.generating')}</div>
              ) : qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR verification code for batch ${batch.batchId}`}
                  className="ot-qr-print-sheet__img"
                />
              ) : null}
            </div>

            <div className="ot-qr-print-sheet__id">{batch.batchId}</div>
            <p className="ot-qr-print-sheet__meta">
              {batch.cropName} • {formatNumber(batch.quantity)} {tEnum('units', batch.unit)} •{' '}
              {tEnum('farmingMethods', batch.farmingMethod)}
            </p>
          </div>

          <div className="ot-qr-dialog__url-box ot-no-print">
            <span className="ot-qr-dialog__url-label">{t('verify.batchIdLabel')} / URL</span>
            <code className="ot-qr-dialog__url-code">{verificationUrl}</code>
          </div>

          <div className="ot-qr-dialog__actions ot-no-print">
            <Button
              variant="emerald"
              size="md"
              iconLeft={<DownloadIcon />}
              onClick={handleDownload}
              disabled={loadingQr || downloading}
            >
              {downloading ? t('qr.downloading') : t('qr.downloadPng')}
            </Button>
            <Button
              variant="outline"
              size="md"
              iconLeft={<PrinterIcon />}
              onClick={handlePrint}
              disabled={loadingQr}
            >
              {t('qr.printLabel')}
            </Button>
            <Button
              variant="outline"
              size="md"
              iconLeft={copied ? <CheckCircleIcon /> : <CopyIcon />}
              onClick={handleCopy}
            >
              {copied ? t('qr.copied') : t('qr.copyLink')}
            </Button>
          </div>

          <div className="ot-qr-dialog__footer ot-no-print">
            <Link to={`/verify/${batch.batchId}`} target="_blank" rel="noopener noreferrer">
              {t('qr.openPublicVerify')} →
            </Link>
          </div>
        </div>
      )}
    </dialog>
  );
}
