import { ANOMALY_CATEGORY_LABELS, resolveCoordinates } from './anomalyEngine.js';

export function toEpochMs(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function toYmdKey(value) {
  const ms = toEpochMs(value);
  if (!ms) return '';
  return new Date(ms).toISOString().slice(0, 10);
}

export function filterByDateRange(items = [], rangeKey = 'all', nowMs = Date.now()) {
  if (!Array.isArray(items)) return [];
  if (rangeKey === 'all') return items;

  const daysMap = {
    '7d': 7,
    '30d': 30,
    '90d': 90,
  };
  const days = daysMap[rangeKey];
  if (!days) return items;

  const cutoffMs = nowMs - days * 24 * 60 * 60 * 1000;
  return items.filter((item) => {
    const itemMs = toEpochMs(item.detectedAt || item.eventTimestamp || item.createdAt || item.updatedAt);
    return itemMs >= cutoffMs;
  });
}

export function paginateItems(items = [], page = 1, pageSize = 10) {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  return {
    items: items.slice(startIndex, startIndex + pageSize),
    page: safePage,
    pageSize,
    totalItems,
    totalPages,
  };
}

export function computeAdminOverviewStats({ users = [], batches = [], alerts = [] }) {
  const totalUsers = users.length;
  const totalFarmers = users.filter((u) => u.role === 'Farmer').length;
  const totalDistributors = users.filter((u) => u.role === 'Distributor').length;
  const totalRetailers = users.filter((u) => u.role === 'Retailer').length;

  const totalBatches = batches.length;
  const activeBatches = batches.filter((b) => b.status === 'Active').length;
  const completedBatches = batches.filter((b) => b.status === 'Completed').length;
  const inTransitBatches = batches.filter(
    (b) => b.supplyChainStage === 'Distributor Dispatched'
  ).length;

  const totalAnomalies = alerts.length;
  const criticalAlerts = alerts.filter(
    (a) => a.severity === 'Critical' && a.resolutionStatus !== 'Resolved'
  ).length;
  const pendingInvestigations = alerts.filter(
    (a) => a.resolutionStatus !== 'Resolved'
  ).length;
  const resolvedAlerts = alerts.filter((a) => a.resolutionStatus === 'Resolved').length;

  return {
    totalUsers,
    totalFarmers,
    totalDistributors,
    totalRetailers,
    totalBatches,
    activeBatches,
    completedBatches,
    inTransitBatches,
    totalAnomalies,
    criticalAlerts,
    pendingInvestigations,
    resolvedAlerts,
  };
}

function buildDistribution(items, getKey, totalOverride = null) {
  const counts = new Map();
  for (const item of items) {
    const key = getKey(item) || 'Not specified';
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const denom = totalOverride ?? Math.max(items.length, 1);
  return Array.from(counts.entries())
    .map(([label, count]) => ({
      label,
      count,
      pct: Math.round((count / denom) * 100),
    }))
    .sort((a, b) => b.count - a.count);
}

export function computeAnalyticsSeries({
  users = [],
  batches = [],
  alerts = [],
  discrepancies = [],
  rangeKey = 'all',
  nowMs = Date.now(),
}) {
  const filteredBatches = filterByDateRange(batches, rangeKey, nowMs);
  const filteredAlerts = filterByDateRange(alerts, rangeKey, nowMs);
  const filteredUsers = filterByDateRange(users, rangeKey, nowMs);
  const filteredDiscs = filterByDateRange(discrepancies, rangeKey, nowMs);

  // 1. Batches created over time
  const batchDateCounts = new Map();
  for (const b of filteredBatches) {
    const day = toYmdKey(b.createdAt) || b.harvestDate;
    if (!day) continue;
    batchDateCounts.set(day, (batchDateCounts.get(day) || 0) + 1);
  }
  const batchesOverTime = Array.from(batchDateCounts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  // 2. Crop category distribution
  const cropCategoryDistribution = buildDistribution(
    filteredBatches,
    (b) => b.cropCategory || 'Uncategorized'
  );

  // 3. Supply-chain stage distribution
  const stageDistribution = buildDistribution(
    filteredBatches,
    (b) => b.supplyChainStage || b.status || 'Batch Created'
  );

  // 4. Anomaly category distribution
  const totalAlertsDenom = Math.max(filteredAlerts.length, 1);
  const anomalyCategoryDistribution = Object.entries(ANOMALY_CATEGORY_LABELS).map(
    ([key, label]) => {
      const count = filteredAlerts.filter((a) => a.category === key).length;
      return { key, label, count, pct: Math.round((count / totalAlertsDenom) * 100) };
    }
  );

  // 5. Severity distribution
  const severityDistribution = ['Critical', 'High', 'Medium', 'Low'].map((sev) => {
    const count = filteredAlerts.filter((a) => a.severity === sev).length;
    return { label: sev, count, pct: Math.round((count / totalAlertsDenom) * 100) };
  });

  // 6. Quantity discrepancy trends
  const discDateMap = new Map();
  for (const d of filteredDiscs) {
    const day = toYmdKey(d.createdAt) || 'Recorded';
    const current = discDateMap.get(day) || { date: day, count: 0, totalAbsVariance: 0 };
    current.count += 1;
    current.totalAbsVariance = Number(
      (current.totalAbsVariance + Math.abs(Number(d.difference || 0))).toFixed(2)
    );
    discDateMap.set(day, current);
  }
  const discrepancyTrends = Array.from(discDateMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // 7. User role distribution
  const totalUsersDenom = Math.max(filteredUsers.length, 1);
  const userRoleDistribution = ['Farmer', 'Distributor', 'Retailer', 'Admin'].map((role) => {
    const count = filteredUsers.filter((u) => u.role === role).length;
    return { label: role, count, pct: Math.round((count / totalUsersDenom) * 100) };
  });

  return {
    counts: {
      batches: filteredBatches.length,
      alerts: filteredAlerts.length,
      users: filteredUsers.length,
      discrepancies: filteredDiscs.length,
    },
    batchesOverTime,
    cropCategoryDistribution,
    stageDistribution,
    anomalyCategoryDistribution,
    severityDistribution,
    discrepancyTrends,
    userRoleDistribution,
  };
}

export function extractGeographicalSummary(batches = [], alerts = []) {
  const locationNodes = [];
  const seenKey = new Set();

  const addLocation = (type, label, batchId, cropName) => {
    const text = String(label || '').trim();
    if (!text) return;
    const key = `${type}::${text.toLowerCase()}::${batchId}`;
    if (seenKey.has(key)) return;
    seenKey.add(key);

    const coords = resolveCoordinates(text);
    locationNodes.push({
      type,
      location: text,
      batchId,
      cropName,
      coords,
      hasCoords: Boolean(coords),
    });
  };

  for (const b of batches) {
    addLocation('Farm Origin', b.farmLocation, b.batchId, b.cropName);
    if (b.distributorLocation) {
      addLocation('Distributor Hub', b.distributorLocation, b.batchId, b.cropName);
    }
    if (b.dispatchDestination) {
      addLocation('Dispatch Destination', b.dispatchDestination, b.batchId, b.cropName);
    }
    if (b.retailLocation) {
      addLocation('Retail Store', b.retailLocation, b.batchId, b.cropName);
    }
  }

  const locationAlerts = alerts.filter(
    (a) =>
      a.category === 'SUSPICIOUS_LOCATION' ||
      a.category === 'UNUSUAL_TRANSPORT_DURATION'
  );

  return {
    nodes: locationNodes,
    mappableNodes: locationNodes.filter((n) => n.hasCoords),
    unmappedNodes: locationNodes.filter((n) => !n.hasCoords),
    locationAlerts,
  };
}
