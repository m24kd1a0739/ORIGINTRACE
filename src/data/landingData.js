export const NAV_LINKS = [
  { label: 'About', href: '#about' },
  { label: 'Journey', href: '#journey' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Features', href: '#features' },
];

export const ABOUT_METRICS = [
  {
    value: '100%',
    label: 'Batch-level provenance',
    detail: 'Every organic lot receives a cryptographic traceability identity at harvest.',
  },
  {
    value: '< 2 sec',
    label: 'Consumer plate verification',
    detail: 'Instant QR scan reveals farm origin, certification, and transit history.',
  },
  {
    value: '24/7',
    label: 'Anomaly & tamper detection',
    detail: 'Automated rules flag yield spikes, route gaps, and expired certificates.',
  },
];

export const JOURNEY_STAGES = [
  {
    id: 'farm',
    step: '01',
    actor: 'Certified Organic Farmer',
    title: 'Geo-Tagged Harvest & Plot Log',
    summary:
      'Farmers record crop variety, harvest weight, and organic plot coordinates right from the field.',
    recordSample: 'PLOT #IND-AP-104 • 420 kg Heirloom Turmeric',
    status: 'Origin Verified',
    icon: 'sprout',
  },
  {
    id: 'certification',
    step: '02',
    actor: 'Organic Inspector & Lab',
    title: 'Soil & Residue Attestation',
    summary:
      'Accredited certifiers attach digital lab reports and NPOP/USDA organic license validity to the batch.',
    recordSample: 'CERT #ORG-2026-991 • Zero Synthetic Residue',
    status: 'Lab Cleared',
    icon: 'shield',
  },
  {
    id: 'logistics',
    step: '03',
    actor: 'Aggregator & Cold-Chain',
    title: 'Sealed Transit & Custody Handoff',
    summary:
      'Every handoff logs timestamp, carrier ID, weight conservation, and temperature compliance.',
    recordSample: 'TRANSIT #TR-508 • 14.2°C Sealed Crate',
    status: 'Chain Intact',
    icon: 'truck',
  },
  {
    id: 'detection',
    step: '04',
    actor: 'ORIGINTRACE Watchdog',
    title: 'Suspicious Record Detection',
    summary:
      'Verification engine cross-checks yield capacity, travel physics, and mass balance to expose fraud.',
    recordSample: '0 Weight Mismatches • 0 Duplicate QR Claims',
    status: 'Anomaly-Free',
    icon: 'alert',
  },
  {
    id: 'consumer',
    step: '05',
    actor: 'Retail Shelf & Consumer',
    title: 'Scan & Trust on Your Plate',
    summary:
      'Shoppers scan the package QR code to view the complete farm-to-plate timeline before buying.',
    recordSample: 'BATCH #OT-8841 • Trust Score 99.4 / 100',
    status: 'Plate Ready',
    icon: 'qr',
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Register Harvest Batch',
    description:
      'Verified organic farmers log harvest quantity, crop type, and farm plot credentials to mint a tamper-evident digital batch passport.',
    tag: 'Farm Gate',
  },
  {
    step: '02',
    title: 'Record Custody Handoffs',
    description:
      'Processors, cold-storage hubs, and distributors sign each transfer with timestamps, location checks, and split-weight accounting.',
    tag: 'Supply Chain',
  },
  {
    step: '03',
    title: 'Flag Suspicious Records',
    description:
      'ORIGINTRACE continuously audits records for impossible harvest yields, uncertified mixing, route time anomalies, or cloned QR IDs.',
    tag: 'Trust Engine',
  },
  {
    step: '04',
    title: 'Verify via Consumer QR',
    description:
      'Consumers scan one QR code on the produce pack to inspect the authentic farmer profile, lab certificates, and full audit status.',
    tag: 'Your Plate',
  },
];

export const KEY_FEATURES = [
  {
    icon: 'shield',
    title: 'Tamper-Evident Provenance Ledger',
    description:
      'Immutable batch lineage links every crate back to its exact certified farm plot, preventing post-harvest record rewriting.',
    badge: 'Core Traceability',
  },
  {
    icon: 'alert',
    title: 'Suspicious Supply-Chain Detector',
    description:
      'Automatically surfaces mass-balance discrepancies, sudden volume inflation, expired organic certificates, and impossible transit speeds.',
    badge: 'Fraud Shield',
  },
  {
    icon: 'qr',
    title: 'Instant Farm-to-Plate QR Passport',
    description:
      'No app required. Shoppers scan a batch QR code to explore origin maps, harvest dates, and authenticity confidence scores.',
    badge: 'Consumer Trust',
  },
  {
    icon: 'sprout',
    title: 'Yield & Acreage Sanity Checks',
    description:
      'Validates declared organic harvest output against registered land area and seasonal crop baselines to stop conventional produce mixing.',
    badge: 'AG-02 Guard',
  },
  {
    icon: 'truck',
    title: 'Custody & Cold-Chain Checkpoints',
    description:
      'Tracks multi-hop custody transfers across aggregators, packhouses, and retailers with timestamped handoff signatures.',
    badge: 'Chain of Custody',
  },
  {
    icon: 'lock',
    title: 'Role-Based Stakeholder Portals',
    description:
      'Dedicated, streamlined workflows tailored for Farmers, Distributors, Quality Inspectors, and everyday Consumers.',
    badge: 'Multi-Role',
  },
];

export const AUTH_ROLES = ['Farmer', 'Distributor', 'Inspector', 'Consumer'];
