import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { GlobeIcon, SearchIcon } from '../../components/Icons';
import { PaginationBar } from '../../components/admin/PaginationBar';
import { extractGeographicalSummary, paginateItems } from '../../utils/adminAnalytics';
import '../farmer/FarmerPages.css';
import './AdminPages.css';

const NODE_COLORS = {
  'Farm Origin': '#059669',
  'Distributor Hub': '#0f4c36',
  'Dispatch Destination': '#d97706',
  'Retail Store': '#1d4ed8',
};

function projectIndiaCoords(lat, lng) {
  // India bounds approx lat 6..37, lng 68..98
  const minLng = 67;
  const maxLng = 99;
  const minLat = 6;
  const maxLat = 37;
  const width = 560;
  const height = 340;
  const pad = 28;

  const x =
    pad +
    ((Math.min(Math.max(lng, minLng), maxLng) - minLng) / (maxLng - minLng)) *
      (width - pad * 2);
  const y =
    height -
    pad -
    ((Math.min(Math.max(lat, minLat), maxLat) - minLat) / (maxLat - minLat)) *
      (height - pad * 2);

  return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
}

export function AdminGeographyPage() {
  const { t, tEnum, formatDate, formatNumber } = useLanguage();
  const { batches, alerts, loading, error, dataScope } = useOutletContext();
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [page, setPage] = useState(1);

  const scopedBatches = useMemo(
    () => batches.filter((b) => (dataScope === 'demo' ? Boolean(b.isDemo) : !b.isDemo)),
    [batches, dataScope]
  );

  const scopedAlerts = useMemo(
    () => alerts.filter((a) => (dataScope === 'demo' ? Boolean(a.isDemo) : !a.isDemo)),
    [alerts, dataScope]
  );

  const geo = useMemo(
    () => extractGeographicalSummary(scopedBatches, scopedAlerts),
    [scopedBatches, scopedAlerts]
  );

  const filteredNodes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return geo.nodes.filter((n) => {
      const matchesQ =
        !q ||
        n.location.toLowerCase().includes(q) ||
        String(n.batchId || '').toLowerCase().includes(q) ||
        String(n.cropName || '').toLowerCase().includes(q);
      const matchesType = typeFilter === 'All' || n.type === typeFilter;
      return matchesQ && matchesType;
    });
  }, [geo.nodes, searchTerm, typeFilter]);

  const pagedNodes = useMemo(() => paginateItems(filteredNodes, page, 10), [filteredNodes, page]);

  return (
    <div className="ot-f-page animate-fade-up">
      <div className="ot-f-page__header">
        <div>
          <span className="ot-f-page__eyebrow">{t('admin.geoEyebrow')}</span>
          <h1 className="ot-f-page__title">
            {t('admin.geoTitle')} (
            {dataScope === 'demo'
              ? t('common.demoSandbox', { count: formatNumber(scopedBatches.length) })
              : t('common.productionRecords', { count: formatNumber(scopedBatches.length) })}
            )
          </h1>
          <p className="ot-f-page__sub">{t('admin.geoSub')}</p>
        </div>
      </div>

      {error && (
        <div className="ot-alert ot-alert--error" role="alert">
          {error}
        </div>
      )}

      <div className="ot-f-kpis">
        <article className="ot-f-kpi ot-f-kpi--primary">
          <span className="ot-f-kpi__label">Recorded Locations</span>
          <strong className="ot-f-kpi__value">{loading ? '—' : geo.nodes.length}</strong>
        </article>
        <article className="ot-f-kpi">
          <span className="ot-f-kpi__label">Validated Coordinates</span>
          <strong className="ot-f-kpi__value is-emerald">
            {loading ? '—' : geo.mappableNodes.length}
          </strong>
        </article>
        <article className="ot-f-kpi">
          <span className="ot-f-kpi__label">Text-Only Locations</span>
          <strong className="ot-f-kpi__value">{loading ? '—' : geo.unmappedNodes.length}</strong>
        </article>
        <article className="ot-f-kpi">
          <span className="ot-f-kpi__label">Location / Transit Alerts</span>
          <strong className="ot-f-kpi__value is-amber">
            {loading ? '—' : geo.locationAlerts.length}
          </strong>
        </article>
      </div>

      {/* Coordinate Plot */}
      <section className="ot-f-card" aria-label="Validated coordinate distribution">
        <div className="ot-f-panel__head">
          <div>
            <h2>Validated Coordinate Map Plot</h2>
            <p>
              Plots only nodes matching verified coordinates in Firestore / reference lookup. No
              synthetic coordinates or fictional transit paths are generated.
            </p>
          </div>
        </div>

        {geo.mappableNodes.length === 0 ? (
          <div className="ot-f-empty">
            <GlobeIcon className="ot-f-empty__icon" />
            <h3>No validated coordinates in current scope</h3>
            <p>
              Recorded batch locations are listed in the table below with &quot;Coordinates
              unavailable&quot;.
            </p>
          </div>
        ) : (
          <div className="ot-geo-map-wrap">
            <svg
              viewBox="0 0 560 340"
              style={{ width: '100%', maxHeight: '340px', display: 'block' }}
              role="img"
              aria-label="Validated supply-chain coordinates plot"
            >
              {[1, 2, 3, 4].map((step) => (
                <line
                  key={`h-${step}`}
                  x1="28"
                  y1={step * 68}
                  x2="532"
                  y2={step * 68}
                  stroke="#dcebe3"
                  strokeDasharray="4 4"
                />
              ))}
              {[1, 2, 3, 4, 5].map((step) => (
                <line
                  key={`v-${step}`}
                  x1={step * 94}
                  y1="20"
                  x2={step * 94}
                  y2="320"
                  stroke="#dcebe3"
                  strokeDasharray="4 4"
                />
              ))}
              {geo.mappableNodes.map((node, idx) => {
                const { x, y } = projectIndiaCoords(node.coords.lat, node.coords.lng);
                const fill = NODE_COLORS[node.type] || '#059669';
                return (
                  <g key={`${node.batchId}-${node.type}-${idx}`}>
                    <circle cx={x} cy={y} r="7" fill={fill} stroke="#ffffff" strokeWidth="2" />
                    <text
                      x={x + 10}
                      y={y + 3}
                      fontSize="10"
                      fontWeight="600"
                      fill="#0b3b28"
                    >
                      {node.location.split(',')[0]} ({node.batchId.slice(-4)})
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="ot-geo-legend">
              {Object.entries(NODE_COLORS).map(([label, color]) => (
                <span key={label}>
                  <i className="ot-geo-dot" style={{ backgroundColor: color }} />
                  {label}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Recorded Supply-Chain Locations Table */}
      <section className="ot-f-card" aria-label="Recorded supply-chain locations">
        <div className="ot-admin-toolbar" style={{ gridTemplateColumns: '1.5fr 1fr' }}>
          <div className="ot-f-search">
            <SearchIcon />
            <input
              type="search"
              placeholder={t('common.search')}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            aria-label={t('common.filter')}
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="ot-f-select"
          >
            <option value="All">{t('common.all')}</option>
            <option value="Farm Origin">Farm Origin</option>
            <option value="Distributor Hub">Distributor Hub</option>
            <option value="Dispatch Destination">Dispatch Destination</option>
            <option value="Retail Store">Retail Store</option>
          </select>
        </div>

        {filteredNodes.length === 0 ? (
          <div className="ot-f-empty">{t('farmer.noMatchingTitle')}</div>
        ) : (
          <>
            <div className="ot-f-table-wrap" style={{ display: 'block' }}>
              <table className="ot-f-table">
                <thead>
                  <tr>
                    <th>{t('farmer.colBatchId')}</th>
                    <th>{t('farmer.colCrop')}</th>
                    <th>{t('verify.currentStageLabel')}</th>
                    <th>{t('farmer.farmLocationLabel')}</th>
                    <th>{t('verify.passportTitle')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedNodes.items.map((node, idx) => (
                    <tr key={`${node.batchId}-${node.type}-${idx}`}>
                      <td>
                        <Link to={`/verify/${node.batchId}`} target="_blank" className="ot-f-batch-code">
                          {node.batchId}
                        </Link>
                      </td>
                      <td>{node.cropName || t('common.unavailable')}</td>
                      <td>{node.type}</td>
                      <td>{node.location}</td>
                      <td>
                        {node.coords
                          ? `${node.coords.lat.toFixed(3)}, ${node.coords.lng.toFixed(3)}`
                          : t('common.unavailable')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={pagedNodes.page}
              totalPages={pagedNodes.totalPages}
              totalItems={pagedNodes.totalItems}
              onPageChange={setPage}
            />
          </>
        )}
      </section>

      {/* Location-related Alerts */}
      <section className="ot-f-card" aria-label={t('admin.geoTitle')}>
        <h2 className="ot-cmd-section-title" style={{ marginBottom: '0.75rem' }}>
          {t('admin.kpiTotalAnomalies')}
        </h2>
        {geo.locationAlerts.length === 0 ? (
          <p className="ot-sc-empty">{t('farmer.noMatchingTitle')}</p>
        ) : (
          <div className="ot-f-table-wrap" style={{ display: 'block' }}>
            <table className="ot-f-table">
              <thead>
                <tr>
                  <th>{t('farmer.colBatchId')}</th>
                  <th>{t('admin.chartAnomalyCat')}</th>
                  <th>{t('admin.chartSeverity')}</th>
                  <th>{t('farmer.notesLabel')}</th>
                  <th>{t('farmer.colCreatedDate')}</th>
                </tr>
              </thead>
              <tbody>
                {geo.locationAlerts.map((a) => (
                  <tr key={a.alertId}>
                    <td>
                      <span className="ot-f-batch-code">{a.batchId}</span>
                    </td>
                    <td>{tEnum('anomalyCategory', a.category, a.categoryLabel)}</td>
                    <td>
                      <span className={`ot-sev-pill is-${String(a.severity).toLowerCase()}`}>
                        {tEnum('severity', a.severity)}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.84rem' }}>{a.explanation}</td>
                    <td>{formatDate(a.detectedAt, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
