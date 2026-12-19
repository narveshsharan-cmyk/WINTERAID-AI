export const RESOURCE_TYPES = [
  'Blankets',
  'Jackets',
  'Sweaters',
  'Socks',
  'Winter Kits',
  'Other essentials',
];

export const URGENCY_LEVELS = ['Critical', 'High', 'Medium', 'Low'];

export const ROLE_PERMISSIONS = {
  Administrator: {
    canVerifyNeeds: true,
    canEditNeeds: true,
    canAddInventory: true,
    canRemoveInventory: true,
    canApproveAllocations: true,
    canRunAllocations: true,
    canManageDonations: true,
    canManageVolunteers: true,
    canCreateDeliveries: true,
    canUpdateDeliveryStatus: true,
    canResetDemo: true,
  },
  'NGO Manager': {
    canVerifyNeeds: false,
    canEditNeeds: true,
    canAddInventory: true,
    canRemoveInventory: false,
    canApproveAllocations: false,
    canRunAllocations: true,
    canManageDonations: true,
    canManageVolunteers: true,
    canCreateDeliveries: true,
    canUpdateDeliveryStatus: true,
    canResetDemo: false,
  },
  Volunteer: {
    canVerifyNeeds: false,
    canEditNeeds: false,
    canAddInventory: false,
    canRemoveInventory: false,
    canApproveAllocations: false,
    canRunAllocations: false,
    canManageDonations: false,
    canManageVolunteers: false,
    canCreateDeliveries: false,
    canUpdateDeliveryStatus: true,
    canResetDemo: false,
  },
};

export function getBadgeStyle(value) {
  const styles = {
    Critical: 'bg-danger/10 text-danger border-danger/20',
    High: 'bg-warning/15 text-amber-800 border-warning/30',
    Medium: 'bg-accent/10 text-accent border-accent/20',
    Low: 'bg-slate-100 text-slate-600 border-slate-200',

    Verified: 'bg-success/10 text-success border-success/20',
    Fulfilled: 'bg-success/10 text-success border-success/20',
    Delivered: 'bg-success/10 text-success border-success/20',
    Available: 'bg-success/10 text-success border-success/20',
    Approved: 'bg-accent/10 text-accent border-accent/20',
    Received: 'bg-accent/10 text-accent border-accent/20',
    Assigned: 'bg-accent/10 text-accent border-accent/20',
    'In Transit': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Pending: 'bg-warning/15 text-amber-800 border-warning/30',
    'Under Review': 'bg-warning/15 text-amber-800 border-warning/30',
    Busy: 'bg-warning/15 text-amber-800 border-warning/30',
    Rejected: 'bg-danger/10 text-danger border-danger/20',
    Cancelled: 'bg-danger/10 text-danger border-danger/20',
    Inactive: 'bg-slate-100 text-slate-500 border-slate-200',
  };
  return styles[value] || 'bg-slate-100 text-slate-700 border-slate-200';
}

export function formatNumber(n) {
  return new Intl.NumberFormat('en-US').format(Number(n) || 0);
}

export function exportToCsv(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvContent = [
    headers.join(','),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const val = row[h] === null || row[h] === undefined ? '' : String(row[h]);
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(',')
    ),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
