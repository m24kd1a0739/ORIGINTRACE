/**
 * ORIGINTRACE — Explainable AI-Assisted Rule-Based Anomaly Detection Engine
 *
 * Honest Architecture Note:
 * This engine uses transparent, deterministic supply-chain consistency rules
 * and configurable risk weights (NOT a black-box trained ML model).
 * Every alert includes human-readable evidence, explanation, and corrective guidance.
 */

export const ANOMALY_CATEGORIES = {
  QUANTITY_MISMATCH: 'QUANTITY_MISMATCH',
  MISSING_STAGE: 'MISSING_STAGE',
  INVALID_SEQUENCE: 'INVALID_SEQUENCE',
  SUSPICIOUS_LOCATION: 'SUSPICIOUS_LOCATION',
  DUPLICATE_EVENT: 'DUPLICATE_EVENT',
  UNUSUAL_TRANSPORT_DURATION: 'UNUSUAL_TRANSPORT_DURATION',
};

export const ANOMALY_CATEGORY_LABELS = {
  [ANOMALY_CATEGORIES.QUANTITY_MISMATCH]: 'Quantity Mismatch',
  [ANOMALY_CATEGORIES.MISSING_STAGE]: 'Missing Supply-Chain Stage',
  [ANOMALY_CATEGORIES.INVALID_SEQUENCE]: 'Invalid Event Sequence',
  [ANOMALY_CATEGORIES.SUSPICIOUS_LOCATION]: 'Suspicious Location Change',
  [ANOMALY_CATEGORIES.DUPLICATE_EVENT]: 'Duplicate Event',
  [ANOMALY_CATEGORIES.UNUSUAL_TRANSPORT_DURATION]: 'Unusual Transport Duration',
};

export const ANOMALY_CONFIG = {
  WEIGHTS: {
    [ANOMALY_CATEGORIES.QUANTITY_MISMATCH]: 30,
    [ANOMALY_CATEGORIES.INVALID_SEQUENCE]: 25,
    [ANOMALY_CATEGORIES.MISSING_STAGE]: 20,
    [ANOMALY_CATEGORIES.SUSPICIOUS_LOCATION]: 15,
    [ANOMALY_CATEGORIES.UNUSUAL_TRANSPORT_DURATION]: 15,
    [ANOMALY_CATEGORIES.DUPLICATE_EVENT]: 10,
  },
  MAX_PLAUSIBLE_GROUND_SPEED_KMH: 110,
  MIN_DISTANCE_FOR_SPEED_CHECK_KM: 120,
  MIN_INTERCITY_TRANSIT_MINUTES: 15,
  MAX_TRANSIT_HOURS: 168, // 7 days
};

/**
 * Validated regional coordinates (lat, lng) for known demo/regional hubs.
 * Coordinates are only used when matched exactly or supplied as "lat, lng" in text.
 * Distances are NEVER invented for unrecognized text locations.
 */
export const VALIDATED_LOCATION_COORDS = {
  tekkali: { lat: 18.6095, lng: 84.2345, label: 'Tekkali, AP' },
  srikakulam: { lat: 18.2949, lng: 83.8938, label: 'Srikakulam, AP' },
  visakhapatnam: { lat: 17.6868, lng: 83.2185, label: 'Visakhapatnam, AP' },
  vizag: { lat: 17.6868, lng: 83.2185, label: 'Visakhapatnam, AP' },
  vijayawada: { lat: 16.5062, lng: 80.648, label: 'Vijayawada, AP' },
  hyderabad: { lat: 17.385, lng: 78.4867, label: 'Hyderabad, TS' },
  bengaluru: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, KA' },
  bangalore: { lat: 12.9716, lng: 77.5946, label: 'Bengaluru, KA' },
  chennai: { lat: 13.0827, lng: 80.2707, label: 'Chennai, TN' },
  mumbai: { lat: 19.076, lng: 72.8777, label: 'Mumbai, MH' },
  delhi: { lat: 28.6139, lng: 77.209, label: 'New Delhi, DL' },
  pune: { lat: 18.5204, lng: 73.8567, label: 'Pune, MH' },
  kolkata: { lat: 22.5726, lng: 88.3639, label: 'Kolkata, WB' },
};

const STAGE_ORDER = {
  'Farm Registered': 1,
  'Produce Harvested': 2,
  'Batch Created': 3,
  'Batch Registered': 3,
  'Distributor Received': 4,
  'Batch Split': 5,
  'Distributor Dispatched': 6,
  'Retailer Received': 7,
  'Available to Consumer': 8,
  'Batch Sold / Closed': 9,
};

const SINGLETON_EVENT_TYPES = new Set([
  'Batch Created',
  'Distributor Received',
  'Distributor Dispatched',
  'Retailer Received',
  'Available to Consumer',
  'Batch Sold / Closed',
]);

export function parseEventEpochMs(event) {
  const raw = event?.eventTimestamp || event?.timestamp || event?.createdAt;
  if (!raw) return null;
  if (typeof raw?.toMillis === 'function') return raw.toMillis();
  if (typeof raw?.seconds === 'number') return raw.seconds * 1000;
  const ms = Date.parse(raw);
  return Number.isNaN(ms) ? null : ms;
}

export function resolveCoordinates(locationStr, explicitCoords = null) {
  if (
    explicitCoords &&
    Number.isFinite(Number(explicitCoords.lat)) &&
    Number.isFinite(Number(explicitCoords.lng))
  ) {
    return { lat: Number(explicitCoords.lat), lng: Number(explicitCoords.lng) };
  }

  const text = String(locationStr || '').trim();
  if (!text) return null;

  // Match explicit "lat, lng" pattern if provided
  const coordMatch = text.match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  if (coordMatch) {
    const lat = Number(coordMatch[1]);
    const lng = Number(coordMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng };
    }
  }

  const lower = text.toLowerCase();
  for (const [key, coords] of Object.entries(VALIDATED_LOCATION_COORDS)) {
    if (lower.includes(key)) {
      return coords;
    }
  }

  return null;
}

export function haversineDistanceKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function buildAlert({
  batchId,
  category,
  severity,
  evidence,
  explanation,
  suggestedAction,
  detectedAt,
  isDemo = false,
}) {
  return {
    alertId: `ALERT-${batchId}-${category}`,
    batchId,
    category,
    categoryLabel: ANOMALY_CATEGORY_LABELS[category] || category,
    severity,
    detectedAt: detectedAt || new Date().toISOString(),
    evidence,
    explanation,
    suggestedAction,
    resolutionStatus: 'Open',
    isDemo: Boolean(isDemo),
  };
}

/**
 * Rule A: Quantity Mismatch
 * Flags when a downstream received, dispatched, or split quantity exceeds available upstream quantity.
 * Note: Dispatching <= available (e.g., 100 kg created -> 100 kg received -> 95 kg dispatched)
 * is valid shrinkage/partial dispatch and is NOT flagged as an excess quantity anomaly.
 */
function detectQuantityMismatch(batch, events, nowIso) {
  const unit = batch.unit || 'kg';
  const originalQty = Number(batch.quantity);

  if (!Number.isFinite(originalQty) || originalQty <= 0) {
    return buildAlert({
      batchId: batch.batchId,
      category: ANOMALY_CATEGORIES.QUANTITY_MISMATCH,
      severity: 'Critical',
      detectedAt: nowIso,
      isDemo: batch.isDemo,
      evidence: { originalQuantity: batch.quantity, unit },
      explanation: `Batch ${batch.batchId} has an invalid or non-positive original quantity (${batch.quantity}).`,
      suggestedAction: 'Audit the farm-gate batch registration record and verify weighbridge logs.',
    });
  }

  const distReceived =
    batch.distributorReceivedQty !== null && batch.distributorReceivedQty !== undefined
      ? Number(batch.distributorReceivedQty)
      : null;
  const distDispatched =
    batch.distributorDispatchedQty !== null && batch.distributorDispatchedQty !== undefined
      ? Number(batch.distributorDispatchedQty)
      : null;
  const retailerReceived =
    batch.retailerReceivedQty !== null && batch.retailerReceivedQty !== undefined
      ? Number(batch.retailerReceivedQty)
      : null;

  // Check distributor received vs farmer original
  if (distReceived !== null && distReceived > originalQty) {
    const excess = Number((distReceived - originalQty).toFixed(3));
    return buildAlert({
      batchId: batch.batchId,
      category: ANOMALY_CATEGORIES.QUANTITY_MISMATCH,
      severity: 'Critical',
      detectedAt: nowIso,
      isDemo: batch.isDemo,
      evidence: {
        expectedAvailableQuantity: originalQty,
        recordedQuantity: distReceived,
        excessQuantity: excess,
        unit,
        stage: 'Distributor Receiving',
      },
      explanation: `Distributor received quantity (${distReceived} ${unit}) exceeds the farmer's recorded harvest quantity (${originalQty} ${unit}) by ${excess} ${unit}.`,
      suggestedAction:
        'Verify the distributor weigh-in receipt against the farmer harvest log and check for uncertified produce mixing.',
    });
  }

  // Check distributor dispatched vs available (distributorReceivedQty if present, else originalQty)
  const availableBeforeDispatch = distReceived !== null ? distReceived : originalQty;
  if (distDispatched !== null && distDispatched > availableBeforeDispatch) {
    const excess = Number((distDispatched - availableBeforeDispatch).toFixed(3));
    return buildAlert({
      batchId: batch.batchId,
      category: ANOMALY_CATEGORIES.QUANTITY_MISMATCH,
      severity: 'Critical',
      detectedAt: nowIso,
      isDemo: batch.isDemo,
      evidence: {
        expectedAvailableQuantity: availableBeforeDispatch,
        dispatchedQuantity: distDispatched,
        excessQuantity: excess,
        unit,
        stage: 'Distributor Dispatch',
      },
      explanation: `The dispatched quantity (${distDispatched} ${unit}) exceeds the recorded available quantity (${availableBeforeDispatch} ${unit}) by ${excess} ${unit}.`,
      suggestedAction:
        'Verify the dispatch record and investigate the quantity difference immediately.',
    });
  }

  // Also check event-level sum of Distributor Dispatched events against availableBeforeDispatch
  const dispatchEvents = events.filter((e) => e.eventType === 'Distributor Dispatched');
  if (dispatchEvents.length > 0) {
    const totalDispatchedFromEvents = dispatchEvents.reduce(
      (sum, ev) => sum + Number(ev.quantity || 0),
      0
    );
    if (totalDispatchedFromEvents > availableBeforeDispatch) {
      const excess = Number((totalDispatchedFromEvents - availableBeforeDispatch).toFixed(3));
      return buildAlert({
        batchId: batch.batchId,
        category: ANOMALY_CATEGORIES.QUANTITY_MISMATCH,
        severity: 'Critical',
        detectedAt: nowIso,
        isDemo: batch.isDemo,
        evidence: {
          expectedAvailableQuantity: availableBeforeDispatch,
          dispatchedQuantity: totalDispatchedFromEvents,
          excessQuantity: excess,
          unit,
          dispatchEventCount: dispatchEvents.length,
        },
        explanation: `Combined dispatched quantity across events (${totalDispatchedFromEvents} ${unit}) exceeds recorded available quantity (${availableBeforeDispatch} ${unit}) by ${excess} ${unit}.`,
        suggestedAction: 'Audit all outbound dispatch events and split allocations for this batch.',
      });
    }
  }

  // Check retailer received vs expected upstream quantity
  const expectedAtRetail =
    distDispatched !== null
      ? distDispatched
      : distReceived !== null
        ? distReceived
        : originalQty;

  if (retailerReceived !== null && retailerReceived > expectedAtRetail) {
    const excess = Number((retailerReceived - expectedAtRetail).toFixed(3));
    return buildAlert({
      batchId: batch.batchId,
      category: ANOMALY_CATEGORIES.QUANTITY_MISMATCH,
      severity: 'Critical',
      detectedAt: nowIso,
      isDemo: batch.isDemo,
      evidence: {
        expectedAvailableQuantity: expectedAtRetail,
        retailerReceivedQuantity: retailerReceived,
        excessQuantity: excess,
        unit,
        stage: 'Retailer Receiving',
      },
      explanation: `Retailer received quantity (${retailerReceived} ${unit}) exceeds upstream dispatched/available quantity (${expectedAtRetail} ${unit}) by ${excess} ${unit}.`,
      suggestedAction:
        'Inspect store receiving documents and confirm no unverified produce was added during transit.',
    });
  }

  return null;
}

/**
 * Rule B: Missing Supply-Chain Stage
 * Detects skipped mandatory custody stages (e.g., Farmer -> Retailer without Distributor).
 */
function detectMissingStage(batch, events, nowIso) {
  const types = new Set(events.map((e) => e.eventType));
  const hasRetailerStage =
    types.has('Retailer Received') ||
    types.has('Available to Consumer') ||
    types.has('Batch Sold / Closed') ||
    batch.retailerReceivedQty !== null && batch.retailerReceivedQty !== undefined;

  const hasDistReceive =
    types.has('Distributor Received') ||
    types.has('Batch Split') ||
    (batch.distributorReceivedQty !== null && batch.distributorReceivedQty !== undefined);

  const hasDistDispatch =
    types.has('Distributor Dispatched') ||
    (batch.distributorDispatchedQty !== null && batch.distributorDispatchedQty !== undefined);

  if (hasRetailerStage && (!hasDistReceive || !hasDistDispatch)) {
    const missing = [];
    if (!hasDistReceive) missing.push('Distributor Received');
    if (!hasDistDispatch) missing.push('Distributor Dispatched');

    return buildAlert({
      batchId: batch.batchId,
      category: ANOMALY_CATEGORIES.MISSING_STAGE,
      severity: 'High',
      detectedAt: nowIso,
      isDemo: batch.isDemo,
      evidence: {
        missingStages: missing,
        recordedEvents: Array.from(types),
      },
      explanation: `Incomplete supply-chain journey: Retailer stage was recorded without required intermediate stage(s): ${missing.join(', ')}.`,
      suggestedAction:
        'Verify whether this batch bypassed distributor custody logging or obtain signed dispatch/receiving records.',
    });
  }

  if (hasDistDispatch && !hasDistReceive && !batch.parentBatchId) {
    return buildAlert({
      batchId: batch.batchId,
      category: ANOMALY_CATEGORIES.MISSING_STAGE,
      severity: 'Medium',
      detectedAt: nowIso,
      isDemo: batch.isDemo,
      evidence: {
        missingStages: ['Distributor Received'],
        recordedEvents: Array.from(types),
      },
      explanation:
        'Distributor dispatch was recorded without an initial Distributor Received inspection record.',
      suggestedAction:
        'Confirm hub intake inspection logs and attach receiving evidence for this lot.',
    });
  }

  return null;
}

/**
 * Rule C: Invalid Event Sequence
 * Detects out-of-order timestamps or lifecycle transitions (e.g., Retailer receives before Distributor dispatches).
 */
function detectInvalidSequence(batch, events, nowIso) {
  if (!events || events.length < 2) return null;

  const timedEvents = events
    .map((ev, index) => ({
      ...ev,
      _epoch: parseEventEpochMs(ev),
      _order: STAGE_ORDER[ev.eventType] ?? 99,
      _index: index,
    }))
    .sort((a, b) => {
      if (a._epoch !== null && b._epoch !== null && a._epoch !== b._epoch) {
        return a._epoch - b._epoch;
      }
      return a._index - b._index;
    });

  // Check chronological stage order violations
  let highestStageSeen = -1;
  let highestEvent = null;

  for (const ev of timedEvents) {
    if (ev._order < highestStageSeen && ev.eventType !== 'Batch Split') {
      return buildAlert({
        batchId: batch.batchId,
        category: ANOMALY_CATEGORIES.INVALID_SEQUENCE,
        severity: 'High',
        detectedAt: nowIso,
        isDemo: batch.isDemo,
        evidence: {
          earlierEvent: {
            eventType: highestEvent.eventType,
            timestamp: highestEvent.eventTimestamp || highestEvent.timestamp,
          },
          laterEvent: {
            eventType: ev.eventType,
            timestamp: ev.eventTimestamp || ev.timestamp,
          },
        },
        explanation: `Invalid event order detected: "${highestEvent.eventType}" occurred chronologically before "${ev.eventType}", reversing the expected farm-to-retail sequence.`,
        suggestedAction:
          'Verify device clocks and timestamps on both stakeholder submissions and audit the custody handoff.',
      });
    }
    if (ev._order > highestStageSeen) {
      highestStageSeen = ev._order;
      highestEvent = ev;
    }
  }

  // Also explicitly compare Retailer Received vs Distributor Dispatched timestamps if both exist
  const dispatchEv = timedEvents.find((e) => e.eventType === 'Distributor Dispatched');
  const retailEv = timedEvents.find((e) => e.eventType === 'Retailer Received');
  if (
    dispatchEv &&
    retailEv &&
    dispatchEv._epoch !== null &&
    retailEv._epoch !== null &&
    retailEv._epoch < dispatchEv._epoch
  ) {
    return buildAlert({
      batchId: batch.batchId,
      category: ANOMALY_CATEGORIES.INVALID_SEQUENCE,
      severity: 'High',
      detectedAt: nowIso,
      isDemo: batch.isDemo,
      evidence: {
        distributorDispatchedAt: dispatchEv.eventTimestamp || dispatchEv.timestamp,
        retailerReceivedAt: retailEv.eventTimestamp || retailEv.timestamp,
      },
      explanation:
        'Retailer receiving timestamp precedes the distributor dispatch timestamp.',
      suggestedAction:
        'Verify dispatch and store receiving timestamps for backdating or entry error.',
    });
  }

  return null;
}

/**
 * Rule D: Suspicious Location Change
 * Uses ONLY validated coordinates or explicit lat/lng strings. Never invents distances.
 */
function detectSuspiciousLocation(batch, events, nowIso, config = ANOMALY_CONFIG) {
  const sorted = [...events]
    .map((ev, idx) => ({
      ...ev,
      _epoch: parseEventEpochMs(ev),
      _coords: resolveCoordinates(ev.location, ev.coordinates),
      _idx: idx,
    }))
    .filter((ev) => ev._epoch !== null && ev._coords !== null)
    .sort((a, b) => a._epoch - b._epoch);

  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const distKm = haversineDistanceKm(prev._coords, curr._coords);
    if (distKm < config.MIN_DISTANCE_FOR_SPEED_CHECK_KM) continue;

    const elapsedHours = Math.max((curr._epoch - prev._epoch) / (1000 * 60 * 60), 0.01);
    const impliedSpeedKmh = distKm / elapsedHours;

    if (impliedSpeedKmh > config.MAX_PLAUSIBLE_GROUND_SPEED_KMH) {
      return buildAlert({
        batchId: batch.batchId,
        category: ANOMALY_CATEGORIES.SUSPICIOUS_LOCATION,
        severity: 'High',
        detectedAt: nowIso,
        isDemo: batch.isDemo,
        evidence: {
          fromLocation: prev.location,
          toLocation: curr.location,
          distanceKm: Math.round(distKm),
          elapsedHours: Number(elapsedHours.toFixed(2)),
          impliedSpeedKmh: Math.round(impliedSpeedKmh),
          maxPlausibleSpeedKmh: config.MAX_PLAUSIBLE_GROUND_SPEED_KMH,
        },
        explanation: `Batch moved ~${Math.round(distKm)} km from "${prev.location}" to "${curr.location}" in ${elapsedHours.toFixed(2)} hours (~${Math.round(impliedSpeedKmh)} km/h), exceeding plausible ground freight speed.`,
        suggestedAction:
          'Verify GPS/location logs, vehicle dispatch records, and check for cloned QR scanning at multiple hubs.',
      });
    }
  }

  return null;
}

/**
 * Rule E: Duplicate Events
 * Detects repeated or conflicting submissions of singleton lifecycle events.
 */
function detectDuplicateEvents(batch, events, nowIso) {
  const counts = new Map();
  for (const ev of events) {
    const type = ev.eventType;
    if (!SINGLETON_EVENT_TYPES.has(type)) continue;
    const list = counts.get(type) || [];
    list.push(ev);
    counts.set(type, list);
  }

  for (const [eventType, list] of counts.entries()) {
    if (list.length > 1) {
      return buildAlert({
        batchId: batch.batchId,
        category: ANOMALY_CATEGORIES.DUPLICATE_EVENT,
        severity: 'Medium',
        detectedAt: nowIso,
        isDemo: batch.isDemo,
        evidence: {
          duplicateEventType: eventType,
          submissionCount: list.length,
          eventIds: list.map((e) => e.eventId || e.id || 'unknown'),
          quantities: list.map((e) => `${e.quantity} ${e.unit || batch.unit}`),
        },
        explanation: `Detected ${list.length} "${eventType}" event submissions for batch ${batch.batchId}, indicating potential duplicate logging or conflicting handoff claims.`,
        suggestedAction:
          'Review the duplicate event entries, verify which handoff is authoritative, and document the finding.',
      });
    }
  }

  return null;
}

/**
 * Rule F: Unusual Transport Duration
 * Checks transit duration between Distributor Dispatched and Retailer Received against configurable bounds.
 */
function detectUnusualTransportDuration(batch, events, nowIso, config = ANOMALY_CONFIG) {
  const dispatchEv = events.find((e) => e.eventType === 'Distributor Dispatched');
  const retailEv = events.find((e) => e.eventType === 'Retailer Received');
  if (!dispatchEv || !retailEv) return null;

  const t1 = parseEventEpochMs(dispatchEv);
  const t2 = parseEventEpochMs(retailEv);
  if (t1 === null || t2 === null || t2 < t1) return null;

  const diffMinutes = (t2 - t1) / (1000 * 60);
  const diffHours = diffMinutes / 60;

  const differentLocations =
    String(dispatchEv.location || '').trim().toLowerCase() !==
    String(retailEv.location || '').trim().toLowerCase();

  if (differentLocations && diffMinutes < config.MIN_INTERCITY_TRANSIT_MINUTES) {
    return buildAlert({
      batchId: batch.batchId,
      category: ANOMALY_CATEGORIES.UNUSUAL_TRANSPORT_DURATION,
      severity: 'Low',
      detectedAt: nowIso,
      isDemo: batch.isDemo,
      evidence: {
        dispatchLocation: dispatchEv.location,
        retailLocation: retailEv.location,
        transitMinutes: Number(diffMinutes.toFixed(1)),
        configuredMinMinutes: config.MIN_INTERCITY_TRANSIT_MINUTES,
      },
      explanation: `Transit between "${dispatchEv.location}" and "${retailEv.location}" completed in ${diffMinutes.toFixed(1)} minutes, which is shorter than the configured minimum (${config.MIN_INTERCITY_TRANSIT_MINUTES} minutes). This is an operational check and not proof of fraud.`,
      suggestedAction: 'Confirm dispatch and receiving clock accuracy with both operators.',
    });
  }

  if (diffHours > config.MAX_TRANSIT_HOURS) {
    return buildAlert({
      batchId: batch.batchId,
      category: ANOMALY_CATEGORIES.UNUSUAL_TRANSPORT_DURATION,
      severity: 'Medium',
      detectedAt: nowIso,
      isDemo: batch.isDemo,
      evidence: {
        transitHours: Number(diffHours.toFixed(1)),
        configuredMaxHours: config.MAX_TRANSIT_HOURS,
      },
      explanation: `Transit duration (${diffHours.toFixed(1)} hours) exceeded the configured ${config.MAX_TRANSIT_HOURS}-hour threshold for perishable produce.`,
      suggestedAction: 'Check cold-chain storage logs and inspect produce freshness at retail intake.',
    });
  }

  return null;
}

/**
 * Calculates a transparent 0–100 risk score without double-counting repeated categories.
 */
export function calculateBatchRiskScore(alerts = [], weights = ANOMALY_CONFIG.WEIGHTS) {
  const activeAlerts = alerts.filter((a) => a.resolutionStatus !== 'Resolved');
  const seenCategories = new Set();
  const contributingReasons = [];
  let totalScore = 0;

  for (const alert of activeAlerts) {
    if (seenCategories.has(alert.category)) continue;
    seenCategories.add(alert.category);
    const weight = Number(weights[alert.category] ?? 10);
    totalScore += weight;
    contributingReasons.push({
      category: alert.category,
      label: alert.categoryLabel || ANOMALY_CATEGORY_LABELS[alert.category] || alert.category,
      points: weight,
      severity: alert.severity,
      explanation: alert.explanation,
    });
  }

  const riskScore = Math.min(100, Math.max(0, totalScore));
  let riskLevel = 'Low';
  if (riskScore >= 80) riskLevel = 'Critical';
  else if (riskScore >= 55) riskLevel = 'High';
  else if (riskScore >= 30) riskLevel = 'Medium';

  return {
    riskScore,
    riskLevel,
    contributingReasons,
    disclaimer:
      'Rule-based supply-chain consistency indicator (0–100) — not proof of fraud.',
  };
}

/**
 * Runs all anomaly detection rules against a single batch and its supply-chain events.
 */
export function analyzeBatchAnomalies(batch, events = [], config = ANOMALY_CONFIG) {
  if (!batch || !batch.batchId) {
    return {
      alerts: [],
      ...calculateBatchRiskScore([], config.WEIGHTS),
    };
  }

  const nowIso = new Date().toISOString();
  const safeEvents = Array.isArray(events) ? events : [];

  const candidates = [
    detectQuantityMismatch(batch, safeEvents, nowIso),
    detectMissingStage(batch, safeEvents, nowIso),
    detectInvalidSequence(batch, safeEvents, nowIso),
    detectSuspiciousLocation(batch, safeEvents, nowIso, config),
    detectDuplicateEvents(batch, safeEvents, nowIso),
    detectUnusualTransportDuration(batch, safeEvents, nowIso, config),
  ].filter(Boolean);

  const riskSummary = calculateBatchRiskScore(candidates, config.WEIGHTS);

  return {
    batchId: batch.batchId,
    alerts: candidates,
    ...riskSummary,
  };
}
