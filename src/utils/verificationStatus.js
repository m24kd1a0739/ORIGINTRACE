export function evaluateCertificationStatus(record) {
  if (!record) {
    return {
      status: 'Not Provided',
      tone: 'neutral',
      explanation: 'No batch record found to inspect certification details.',
    };
  }

  const certName = String(record.certificationName || '').trim();
  const certId = String(record.certificationId || '').trim();
  const hasDetails = Boolean(certName || certId);

  if (record.certificationStatus === 'Verified') {
    return {
      status: 'Verified',
      tone: 'verified',
      explanation:
        'Certification details have been confirmed through an authorized verification review.',
    };
  }

  if (hasDetails || record.certificationStatus === 'Claimed') {
    return {
      status: 'Claimed',
      tone: 'claimed',
      explanation:
        'Certification name or ID was self-reported by the farmer and has not yet been independently verified by an accredited auditor.',
    };
  }

  return {
    status: 'Not Provided',
    tone: 'neutral',
    explanation:
      'No organic or third-party certification details were supplied for this produce batch.',
  };
}

export function evaluateVerificationStatus(record) {
  if (!record) {
    return {
      status: 'Information Not Available',
      tone: 'unavailable',
      headline: 'No traceability record matches this Batch ID.',
      warnings: [
        'This batch ID may be invalid, mistyped, or removed from the registry.',
      ],
      notes: [],
    };
  }

  const warnings = [];
  const notes = [];

  if (record.anomalyFlag) {
    warnings.push(
      record.anomalyReason ||
        'This batch has been flagged by supply-chain integrity checks for further audit.'
    );
  }

  const activeWarnings = Array.isArray(record.activeWarnings) ? record.activeWarnings : [];
  activeWarnings.forEach((warningText) => {
    if (!warnings.includes(warningText)) {
      warnings.push(warningText);
    }
  });

  const discrepancies = Array.isArray(record.discrepancies) ? record.discrepancies : [];
  discrepancies.forEach((disc) => {
    const isExcessOrLargeLoss =
      Number(disc.actualQuantity) > Number(disc.expectedQuantity) ||
      (Number(disc.expectedQuantity) > 0 &&
        Math.abs(Number(disc.difference)) / Number(disc.expectedQuantity) > 0.15);

    if (isExcessOrLargeLoss) {
      const msg =
        disc.reason ||
        `Quantity mismatch at ${disc.stage}: expected ${disc.expectedQuantity} ${disc.unit}, recorded ${disc.actualQuantity} ${disc.unit}.`;
      if (!warnings.includes(msg)) warnings.push(msg);
    }
  });

  if (record.supplyChainStage === 'Delivery Rejected') {
    warnings.push('A delivery handoff for this batch was rejected during supply-chain inspection.');
  }

  if (!record.quantity || Number(record.quantity) <= 0) {
    warnings.push('Reported produce quantity is invalid or zero.');
  }

  if (record.harvestDate && /^\d{4}-\d{2}-\d{2}$/.test(record.harvestDate)) {
    const harvestTime = new Date(`${record.harvestDate}T00:00:00Z`).getTime();
    const tomorrowTime = Date.now() + 24 * 60 * 60 * 1000;
    if (harvestTime > tomorrowTime) {
      warnings.push(
        `Harvest date (${record.harvestDate}) is in the future, which conflicts with a harvested batch record.`
      );
    }
  }

  const certText = `${record.certificationName || ''} ${record.certificationId || ''}`.toLowerCase();
  if (record.farmingMethod === 'Conventional' && certText.includes('organic')) {
    warnings.push(
      'Batch is marked as Conventional farming while referencing an Organic certification label.'
    );
  }

  const historyList = Array.isArray(record.history) ? record.history : [];
  if ((record.status === 'Active' || record.status === 'Completed') && historyList.length === 0) {
    warnings.push('Supply-chain status indicates progression, but journey history is empty.');
  }

  if (warnings.length > 0) {
    return {
      status: 'Suspicious Record Detected',
      tone: 'suspicious',
      headline: 'Discrepancies or supply-chain warnings were detected for this batch.',
      warnings,
      notes,
    };
  }

  const certEval = evaluateCertificationStatus(record);
  const missingProvenance = [];

  if (!String(record.farmName || '').trim()) {
    missingProvenance.push('Registered farm name was not provided.');
  }
  if (!String(record.farmLocation || '').trim()) {
    missingProvenance.push('Farm location is missing.');
  }
  if (record.status === 'Pending' && historyList.length <= 1) {
    missingProvenance.push(
      'Batch is currently at farm-gate Pending status and has not yet recorded distributor or retailer custody handoffs.'
    );
  }

  if (missingProvenance.length > 0) {
    return {
      status: 'Incomplete Traceability',
      tone: 'incomplete',
      headline: 'Farm-gate batch data is present, with downstream supply-chain steps still pending.',
      warnings: [],
      notes: missingProvenance,
    };
  }

  const extraNote =
    certEval.status === 'Verified'
      ? 'Full farm-to-retail supply-chain records and verified certification are present.'
      : 'Full supply-chain custody records are present with zero quantity discrepancies (see Certification Status for organic claim details).';

  return {
    status: 'Traceability Record Available',
    tone: 'available',
    headline: 'Chronological supply-chain traceability records are available and reconciled.',
    warnings: [],
    notes: [extraNote],
  };
}
