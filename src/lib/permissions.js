export const ROLES = {
  superadmin: ['*'],
  manager: [
    'dashboard', 'finance.read', 'finance.refund', 'reports',
    'customers.read', 'customers.write', 'customers.delete',
    'purchases.read', 'purchases.write', 'attendance',
    'plans', 'coupons', 'content', 'reviews', 'enquiries', 'settings', 'logs',
  ],
  staff: ['dashboard', 'customers.read', 'customers.write', 'purchases.read', 'attendance', 'enquiries'],
};

export const can = (admin, permission) => {
  const granted = Object.hasOwn(ROLES, admin?.role ?? '') ? ROLES[admin.role] : [];
  return granted.includes('*') || granted.includes(permission);
};
