export const ROLES = {
  FARMER: 'Farmer',
  DISTRIBUTOR: 'Distributor',
  RETAILER: 'Retailer',
  ADMIN: 'Admin',
};

export const SELF_REGISTER_ROLES = [
  {
    value: ROLES.FARMER,
    label: 'Farmer',
    description: 'Log organic harvest batches, plot origins, and farm-gate certifications.',
  },
  {
    value: ROLES.DISTRIBUTOR,
    label: 'Distributor',
    description: 'Record cold-chain custody transfers, transit weights, and hub checkpoints.',
  },
  {
    value: ROLES.RETAILER,
    label: 'Retailer',
    description: 'Verify incoming organic lots and publish consumer-ready QR passports.',
  },
];

export const ALL_VALID_ROLES = Object.values(ROLES);

export const ROLE_DASHBOARD_PATHS = {
  [ROLES.FARMER]: '/dashboard/farmer',
  [ROLES.DISTRIBUTOR]: '/dashboard/distributor',
  [ROLES.RETAILER]: '/dashboard/retailer',
  [ROLES.ADMIN]: '/dashboard/admin',
};

export function getDashboardPathForRole(role) {
  return ROLE_DASHBOARD_PATHS[role] || '/login';
}

export function isAllowedSelfRegisterRole(role) {
  return SELF_REGISTER_ROLES.some((item) => item.value === role);
}
