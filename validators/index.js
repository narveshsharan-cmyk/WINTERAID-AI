export const VALID_ROLES = ['Administrator', 'NGO Manager', 'Volunteer'];

export const RESOURCE_TYPES = [
  'Blankets',
  'Jackets',
  'Sweaters',
  'Socks',
  'Winter Kits',
  'Other essentials',
];

export const URGENCY_LEVELS = ['Critical', 'High', 'Medium', 'Low'];

export const NEED_STATUSES = [
  'Pending',
  'Under Review',
  'Verified',
  'Approved',
  'Fulfilled',
  'Rejected',
];

export const VERIFICATION_STATUSES = ['Pending', 'Verified', 'Rejected'];

export const DONATION_STATUSES = ['Pending', 'Received', 'Verified'];

export const VOLUNTEER_STATUSES = ['Available', 'Assigned', 'Busy', 'Inactive'];

export const DELIVERY_STATUSES = [
  'Pending',
  'Assigned',
  'In Transit',
  'Delivered',
  'Cancelled',
];

export class ValidationError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
    this.details = details;
  }
}

export class AuthorizationError extends Error {
  constructor(message = 'Forbidden: insufficient role permissions') {
    super(message);
    this.name = 'AuthorizationError';
    this.statusCode = 403;
  }
}

export class NotFoundError extends Error {
  constructor(message = 'Resource not found') {
    super(message);
    this.name = 'NotFoundError';
    this.statusCode = 404;
  }
}

export class ConflictError extends Error {
  constructor(message = 'Operation conflicts with current state') {
    super(message);
    this.name = 'ConflictError';
    this.statusCode = 409;
  }
}

export function extractRole(headers = {}) {
  const raw =
    headers['x-user-role'] ||
    headers['X-User-Role'] ||
    headers['x-role'] ||
    'Administrator';
  if (!VALID_ROLES.includes(raw)) {
    throw new AuthorizationError(`Invalid role "${raw}". Allowed: ${VALID_ROLES.join(', ')}`);
  }
  return raw;
}

export function requireRole(role, allowedRoles) {
  if (!allowedRoles.includes(role)) {
    throw new AuthorizationError(
      `Role "${role}" is not authorized for this action. Required: ${allowedRoles.join(' or ')}`
    );
  }
}

function assertPositiveInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new ValidationError(`${fieldName} must be a positive integer`);
  }
  return num;
}

function assertNonNegativeInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    throw new ValidationError(`${fieldName} must be a non-negative integer`);
  }
  return num;
}

function assertNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError(`${fieldName} is required and must be a non-empty string`);
  }
  return value.trim();
}

export function validateNeedInput(payload, isUpdate = false) {
  if (!payload || typeof payload !== 'object') {
    throw new ValidationError('Request body must be a JSON object');
  }
  const clean = {};

  if (!isUpdate || payload.location !== undefined) {
    clean.location = assertNonEmptyString(payload.location, 'location');
  }
  if (!isUpdate || payload.region !== undefined) {
    clean.region = payload.region ? String(payload.region).trim() : 'General';
  }
  if (!isUpdate || payload.resourceType !== undefined) {
    if (!RESOURCE_TYPES.includes(payload.resourceType)) {
      throw new ValidationError(`resourceType must be one of: ${RESOURCE_TYPES.join(', ')}`);
    }
    clean.resourceType = payload.resourceType;
  }
  if (!isUpdate || payload.requiredQuantity !== undefined) {
    clean.requiredQuantity = assertPositiveInt(payload.requiredQuantity, 'requiredQuantity');
  }
  if (!isUpdate || payload.urgency !== undefined) {
    if (!URGENCY_LEVELS.includes(payload.urgency)) {
      throw new ValidationError(`urgency must be one of: ${URGENCY_LEVELS.join(', ')}`);
    }
    clean.urgency = payload.urgency;
  }
  if (!isUpdate || payload.description !== undefined) {
    clean.description = assertNonEmptyString(payload.description, 'description');
  }
  if (payload.beneficiaries !== undefined) {
    clean.beneficiaries = assertNonNegativeInt(payload.beneficiaries, 'beneficiaries');
  } else if (!isUpdate) {
    clean.beneficiaries = Math.max(1, Math.round((clean.requiredQuantity || 10) * 1.2));
  }
  if (payload.coordinates !== undefined) {
    if (
      !Array.isArray(payload.coordinates) ||
      payload.coordinates.length !== 2 ||
      Number.isNaN(Number(payload.coordinates[0])) ||
      Number.isNaN(Number(payload.coordinates[1]))
    ) {
      throw new ValidationError('coordinates must be a [lat, lng] numeric pair');
    }
    clean.coordinates = [Number(payload.coordinates[0]), Number(payload.coordinates[1])];
  } else if (!isUpdate) {
    clean.coordinates = [33.6844, 73.0479];
  }
  if (payload.verificationStatus !== undefined) {
    if (!VERIFICATION_STATUSES.includes(payload.verificationStatus)) {
      throw new ValidationError(
        `verificationStatus must be one of: ${VERIFICATION_STATUSES.join(', ')}`
      );
    }
    clean.verificationStatus = payload.verificationStatus;
  }
  if (payload.status !== undefined) {
    if (!NEED_STATUSES.includes(payload.status)) {
      throw new ValidationError(`status must be one of: ${NEED_STATUSES.join(', ')}`);
    }
    clean.status = payload.status;
  }

  return clean;
}

export function validateInventoryCreate(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new ValidationError('Request body must be a JSON object');
  }
  if (!RESOURCE_TYPES.includes(payload.resourceType)) {
    throw new ValidationError(`resourceType must be one of: ${RESOURCE_TYPES.join(', ')}`);
  }
  return {
    resourceType: payload.resourceType,
    itemName: assertNonEmptyString(payload.itemName, 'itemName'),
    quantity: assertNonNegativeInt(payload.quantity, 'quantity'),
    unit: payload.unit ? String(payload.unit).trim() : 'units',
    minThreshold:
      payload.minThreshold !== undefined
        ? assertNonNegativeInt(payload.minThreshold, 'minThreshold')
        : 200,
    warehouseLocation: assertNonEmptyString(
      payload.warehouseLocation || 'Central Logistics Hub — Islamabad',
      'warehouseLocation'
    ),
  };
}

export function validateInventoryUpdate(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new ValidationError('Request body must be a JSON object');
  }
  const clean = {};
  if (payload.delta !== undefined) {
    const delta = Number(payload.delta);
    if (!Number.isInteger(delta) || delta === 0) {
      throw new ValidationError('delta must be a non-zero integer');
    }
    clean.delta = delta;
  }
  if (payload.quantity !== undefined) {
    clean.quantity = assertNonNegativeInt(payload.quantity, 'quantity');
  }
  if (payload.minThreshold !== undefined) {
    clean.minThreshold = assertNonNegativeInt(payload.minThreshold, 'minThreshold');
  }
  if (payload.itemName !== undefined) {
    clean.itemName = assertNonEmptyString(payload.itemName, 'itemName');
  }
  if (payload.warehouseLocation !== undefined) {
    clean.warehouseLocation = assertNonEmptyString(payload.warehouseLocation, 'warehouseLocation');
  }
  clean.reason = payload.reason ? String(payload.reason).trim() : 'Manual inventory adjustment';
  return clean;
}

export function validateDonationInput(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new ValidationError('Request body must be a JSON object');
  }
  if (!RESOURCE_TYPES.includes(payload.category)) {
    throw new ValidationError(`category must be one of: ${RESOURCE_TYPES.join(', ')}`);
  }
  const status = payload.status || 'Received';
  if (!DONATION_STATUSES.includes(status)) {
    throw new ValidationError(`status must be one of: ${DONATION_STATUSES.join(', ')}`);
  }
  return {
    donorName: assertNonEmptyString(payload.donorName, 'donorName'),
    donorType: payload.donorType ? String(payload.donorType).trim() : 'Individual',
    contact: assertNonEmptyString(payload.contact || 'N/A', 'contact'),
    category: payload.category,
    quantity: assertPositiveInt(payload.quantity, 'quantity'),
    date: payload.date || new Date().toISOString().slice(0, 10),
    status,
    inventoryItemId: payload.inventoryItemId || null,
    notes: payload.notes ? String(payload.notes).trim() : '',
  };
}

export function validateVolunteerInput(payload, isUpdate = false) {
  if (!payload || typeof payload !== 'object') {
    throw new ValidationError('Request body must be a JSON object');
  }
  const clean = {};
  if (!isUpdate || payload.name !== undefined) {
    clean.name = assertNonEmptyString(payload.name, 'name');
  }
  if (!isUpdate || payload.email !== undefined) {
    clean.email = assertNonEmptyString(payload.email, 'email');
  }
  if (!isUpdate || payload.phone !== undefined) {
    clean.phone = assertNonEmptyString(payload.phone, 'phone');
  }
  if (!isUpdate || payload.area !== undefined) {
    clean.area = assertNonEmptyString(payload.area, 'area');
  }
  if (!isUpdate || payload.availability !== undefined) {
    clean.availability = payload.availability ? String(payload.availability).trim() : 'Full-Time';
  }
  if (payload.skills !== undefined) {
    clean.skills = Array.isArray(payload.skills)
      ? payload.skills.map((s) => String(s).trim()).filter(Boolean)
      : String(payload.skills)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
  } else if (!isUpdate) {
    clean.skills = [];
  }
  if (payload.status !== undefined) {
    if (!VOLUNTEER_STATUSES.includes(payload.status)) {
      throw new ValidationError(`status must be one of: ${VOLUNTEER_STATUSES.join(', ')}`);
    }
    clean.status = payload.status;
  } else if (!isUpdate) {
    clean.status = 'Available';
  }
  return clean;
}

export function validateDeliveryCreate(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new ValidationError('Request body must be a JSON object');
  }
  if (!RESOURCE_TYPES.includes(payload.resourceType)) {
    throw new ValidationError(`resourceType must be one of: ${RESOURCE_TYPES.join(', ')}`);
  }
  return {
    needId: payload.needId || null,
    resourceType: payload.resourceType,
    quantity: assertPositiveInt(payload.quantity, 'quantity'),
    volunteerId: payload.volunteerId || null,
    pickupLocation: assertNonEmptyString(
      payload.pickupLocation || 'Central Logistics Hub — Islamabad',
      'pickupLocation'
    ),
    destination: assertNonEmptyString(payload.destination, 'destination'),
    coordinates: Array.isArray(payload.coordinates) ? payload.coordinates : [33.6844, 73.0479],
  };
}

export function validateDeliveryUpdate(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new ValidationError('Request body must be a JSON object');
  }
  const clean = {};
  if (payload.status !== undefined) {
    if (!DELIVERY_STATUSES.includes(payload.status)) {
      throw new ValidationError(`status must be one of: ${DELIVERY_STATUSES.join(', ')}`);
    }
    clean.status = payload.status;
  }
  if (payload.volunteerId !== undefined) {
    clean.volunteerId = payload.volunteerId;
  }
  if (payload.note !== undefined) {
    clean.note = String(payload.note).trim();
  }
  return clean;
}
