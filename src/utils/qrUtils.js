import QRCode from 'qrcode';

export const BATCH_ID_PATTERN = /^ORG-20\d{2}-\d{4,}(?:-[A-Z0-9]{1,4})?$/;

export function isValidBatchId(value) {
  return BATCH_ID_PATTERN.test(String(value || '').trim().toUpperCase());
}

export function getVerificationBaseUrl() {
  const configured = String(import.meta?.env?.VITE_PUBLIC_APP_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (configured) {
    return configured;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'http://localhost:5173';
}

export function getVerificationUrl(batchId) {
  const normalized = String(batchId || '').trim().toUpperCase();
  return `${getVerificationBaseUrl()}/verify/${encodeURIComponent(normalized)}`;
}

export function extractBatchIdFromQrPayload(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return null;

  const directUpper = trimmed.toUpperCase();
  if (BATCH_ID_PATTERN.test(directUpper)) {
    return directUpper;
  }

  try {
    const parsedUrl = trimmed.startsWith('/')
      ? new URL(trimmed, 'https://origintrace.local')
      : new URL(trimmed);

    const segments = parsedUrl.pathname.split('/').filter(Boolean);
    const verifyIndex = segments.findIndex((seg) => seg.toLowerCase() === 'verify');
    if (verifyIndex !== -1 && segments[verifyIndex + 1]) {
      const candidate = decodeURIComponent(segments[verifyIndex + 1]).trim().toUpperCase();
      if (BATCH_ID_PATTERN.test(candidate)) {
        return candidate;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export async function generateQrDataUrl(url, width = 512) {
  return QRCode.toDataURL(url, {
    width,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0D2B1D',
      light: '#FFFFFF',
    },
  });
}

export async function downloadLabeledQrPng({ batchId, cropName, verificationUrl }) {
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, verificationUrl, {
    width: 520,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#0D2B1D',
      light: '#FFFFFF',
    },
  });

  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 640;
  labelCanvas.height = 790;
  const ctx = labelCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to generate PNG label in this browser.');
  }

  // White card background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, labelCanvas.width, labelCanvas.height);

  // Forest green header band
  ctx.fillStyle = '#0D2B1D';
  ctx.fillRect(0, 0, labelCanvas.width, 96);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ORIGINTRACE', labelCanvas.width / 2, 46);

  ctx.fillStyle = '#34D399';
  ctx.font = '600 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('From Farm to Trust • Scan to Verify Produce', labelCanvas.width / 2, 74);

  // Crisp QR code
  ctx.drawImage(qrCanvas, 60, 118, 520, 520);

  // Batch ID & Crop Name footer
  ctx.fillStyle = '#0D2B1D';
  ctx.font = 'bold 30px monospace';
  ctx.fillText(batchId, labelCanvas.width / 2, 686);

  ctx.fillStyle = '#3B5547';
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  const safeCrop = String(cropName || 'Organic Produce Batch').slice(0, 40);
  ctx.fillText(safeCrop, labelCanvas.width / 2, 722);

  ctx.fillStyle = '#5A7466';
  ctx.font = '500 13px system-ui, -apple-system, sans-serif';
  ctx.fillText(verificationUrl.slice(0, 68), labelCanvas.width / 2, 756);

  const link = document.createElement('a');
  link.download = `ORIGINTRACE-${batchId}.png`;
  link.href = labelCanvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
