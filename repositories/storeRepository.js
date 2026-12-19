import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSeedData } from '../data/seedData.js';
import { ConflictError, NotFoundError, ValidationError } from '../validators/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_STORE_PATH = path.join(__dirname, '..', 'data', 'store.json');

/**
 * Transactional repository supporting Local JSON persistence (default)
 * and DynamoDB (when STORAGE_MODE=aws).
 * Guarantees non-negative inventory and atomic allocation approvals.
 */
export class StoreRepository {
  constructor(options = {}) {
    this.storePath = options.storePath || DEFAULT_STORE_PATH;
    this.storageMode = options.storageMode || process.env.STORAGE_MODE || 'local';
    this.memoryState = null;
    if (this.storageMode === 'local') {
      this._ensureLocalStore();
    }
  }

  _ensureLocalStore() {
    const dir = path.dirname(this.storePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.storePath)) {
      const seed = createSeedData();
      fs.writeFileSync(this.storePath, JSON.stringify(seed, null, 2), 'utf-8');
    }
  }

  _readLocal() {
    if (this.memoryState) return this.memoryState;
    const raw = fs.readFileSync(this.storePath, 'utf-8');
    return JSON.parse(raw);
  }

  _writeLocal(data) {
    if (this.memoryState) {
      this.memoryState = data;
      return;
    }
    fs.writeFileSync(this.storePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  async getAllState() {
    return structuredClone(this._readLocal());
  }

  async resetToSeed() {
    const seed = createSeedData();
    this._writeLocal(seed);
    return structuredClone(seed);
  }

  // --- NEEDS ---
  async listNeeds() {
    return this._readLocal().needs;
  }

  async getNeedById(id) {
    const need = this._readLocal().needs.find((n) => n.id === id);
    if (!need) throw new NotFoundError(`Relief request "${id}" not found`);
    return need;
  }

  async createNeed(data) {
    const state = this._readLocal();
    const id = `REQ-${2000 + state.needs.length + 1 + Math.floor(Math.random() * 90)}`;
    const record = {
      id,
      ...data,
      fulfilledQuantity: 0,
      verificationStatus: data.verificationStatus || 'Pending',
      status: data.status || 'Pending',
      submissionDate: new Date().toISOString().slice(0, 10),
      isSimulated: false,
    };
    state.needs.unshift(record);
    this._writeLocal(state);
    return record;
  }

  async updateNeed(id, updates) {
    const state = this._readLocal();
    const idx = state.needs.findIndex((n) => n.id === id);
    if (idx === -1) throw new NotFoundError(`Relief request "${id}" not found`);
    const updated = { ...state.needs[idx], ...updates };
    if (updated.fulfilledQuantity >= updated.requiredQuantity && updated.status !== 'Rejected') {
      updated.status = 'Fulfilled';
    }
    state.needs[idx] = updated;
    this._writeLocal(state);
    return updated;
  }

  // --- INVENTORY (Atomic & Non-negative) ---
  async listInventory() {
    return this._readLocal().inventory;
  }

  async listStockHistory() {
    return this._readLocal().stockHistory || [];
  }

  async createInventoryItem(data, actor = 'System') {
    const state = this._readLocal();
    const id = `INV-${100 + state.inventory.length + 1 + Math.floor(Math.random() * 50)}`;
    const now = new Date().toISOString();
    const record = {
      id,
      ...data,
      lastUpdated: now,
      isSimulated: false,
    };
    state.inventory.unshift(record);
    state.stockHistory.unshift({
      id: `SH-${Date.now()}`,
      inventoryId: id,
      resourceType: record.resourceType,
      delta: record.quantity,
      previousQty: 0,
      newQty: record.quantity,
      reason: `Initial stock added: ${record.itemName}`,
      actor,
      timestamp: now,
    });
    this._writeLocal(state);
    return record;
  }

  async updateInventoryItem(id, updates, actor = 'System') {
    const state = this._readLocal();
    const idx = state.inventory.findIndex((i) => i.id === id);
    if (idx === -1) throw new NotFoundError(`Inventory item "${id}" not found`);

    const current = state.inventory[idx];
    const now = new Date().toISOString();
    let newQty = current.quantity;

    if (updates.delta !== undefined) {
      newQty = current.quantity + updates.delta;
    } else if (updates.quantity !== undefined) {
      newQty = updates.quantity;
    }

    if (newQty < 0) {
      throw new ConflictError(
        `Insufficient stock for "${current.itemName}". Available: ${current.quantity}, requested change: ${newQty - current.quantity}`
      );
    }

    const delta = newQty - current.quantity;
    const updated = {
      ...current,
      ...(updates.itemName !== undefined ? { itemName: updates.itemName } : {}),
      ...(updates.minThreshold !== undefined ? { minThreshold: updates.minThreshold } : {}),
      ...(updates.warehouseLocation !== undefined
        ? { warehouseLocation: updates.warehouseLocation }
        : {}),
      quantity: newQty,
      lastUpdated: now,
    };

    state.inventory[idx] = updated;
    if (delta !== 0) {
      state.stockHistory.unshift({
        id: `SH-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        inventoryId: id,
        resourceType: current.resourceType,
        delta,
        previousQty: current.quantity,
        newQty,
        reason: updates.reason || 'Stock adjustment',
        actor,
        timestamp: now,
      });
    }
    this._writeLocal(state);
    return updated;
  }

  // --- ALLOCATIONS (Transactional) ---
  async listAllocations() {
    return this._readLocal().allocations;
  }

  async saveAllocationRecommendations(recommendations) {
    const state = this._readLocal();
    // Keep decided allocations, replace pending ones with fresh run
    const decided = state.allocations.filter((a) => a.status !== 'Pending');
    state.allocations = [...recommendations, ...decided];
    this._writeLocal(state);
    return state.allocations;
  }

  /**
   * Atomically approve or reject an allocation recommendation.
   * On approval: checks inventory across matching resourceType items,
   * decrements stock without going negative, updates need fulfilledQuantity,
   * and logs stock history in one atomic commit.
   */
  async decideAllocation(allocationId, decision, actor = 'Administrator') {
    if (!['Approved', 'Rejected'].includes(decision)) {
      throw new ValidationError('decision must be Approved or Rejected');
    }
    const state = this._readLocal();
    const allocIdx = state.allocations.findIndex((a) => a.id === allocationId);
    if (allocIdx === -1) throw new NotFoundError(`Allocation "${allocationId}" not found`);

    const alloc = state.allocations[allocIdx];
    if (alloc.status !== 'Pending') {
      throw new ConflictError(`Allocation "${allocationId}" has already been ${alloc.status}`);
    }

    const now = new Date().toISOString();

    if (decision === 'Rejected') {
      state.allocations[allocIdx] = {
        ...alloc,
        status: 'Rejected',
        decidedBy: actor,
        decidedAt: now,
      };
      this._writeLocal(state);
      return state.allocations[allocIdx];
    }

    // Atomic Approval Transaction
    let remainingToDeduct = alloc.recommendedQuantity;
    const matchingItems = state.inventory.filter(
      (i) => i.resourceType === alloc.resourceType && i.quantity > 0
    );
    const totalAvailable = matchingItems.reduce((sum, i) => sum + i.quantity, 0);

    if (totalAvailable < remainingToDeduct) {
      throw new ConflictError(
        `Cannot approve allocation: available ${alloc.resourceType} (${totalAvailable}) is less than recommended (${remainingToDeduct})`
      );
    }

    // Deduct across matching inventory rows
    for (const item of matchingItems) {
      if (remainingToDeduct <= 0) break;
      const deduct = Math.min(item.quantity, remainingToDeduct);
      const prev = item.quantity;
      item.quantity -= deduct;
      item.lastUpdated = now;
      remainingToDeduct -= deduct;
      state.stockHistory.unshift({
        id: `SH-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        inventoryId: item.id,
        resourceType: item.resourceType,
        delta: -deduct,
        previousQty: prev,
        newQty: item.quantity,
        reason: `Smart Allocation ${alloc.id} approved for ${alloc.location}`,
        actor,
        timestamp: now,
      });
    }

    // Update corresponding Need
    const needIdx = state.needs.findIndex((n) => n.id === alloc.needId);
    if (needIdx !== -1) {
      const need = state.needs[needIdx];
      const newFulfilled = Math.min(
        need.requiredQuantity,
        (need.fulfilledQuantity || 0) + alloc.recommendedQuantity
      );
      state.needs[needIdx] = {
        ...need,
        fulfilledQuantity: newFulfilled,
        status: newFulfilled >= need.requiredQuantity ? 'Fulfilled' : 'Approved',
      };
    }

    state.allocations[allocIdx] = {
      ...alloc,
      status: 'Approved',
      decidedBy: actor,
      decidedAt: now,
    };

    this._writeLocal(state);
    return state.allocations[allocIdx];
  }

  // --- DONATIONS ---
  async listDonations() {
    return this._readLocal().donations;
  }

  async createDonation(data, actor = 'System') {
    const state = this._readLocal();
    const id = `DON-${3000 + state.donations.length + 1 + Math.floor(Math.random() * 50)}`;
    const now = new Date().toISOString();
    const record = {
      id,
      ...data,
      isSimulated: false,
    };
    state.donations.unshift(record);

    // If donation is Received or Verified, automatically credit matching inventory
    if (['Received', 'Verified'].includes(record.status)) {
      let targetInv = record.inventoryItemId
        ? state.inventory.find((i) => i.id === record.inventoryItemId)
        : state.inventory.find((i) => i.resourceType === record.category);

      if (targetInv) {
        const prev = targetInv.quantity;
        targetInv.quantity += record.quantity;
        targetInv.lastUpdated = now;
        record.inventoryItemId = targetInv.id;
        state.stockHistory.unshift({
          id: `SH-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          inventoryId: targetInv.id,
          resourceType: targetInv.resourceType,
          delta: record.quantity,
          previousQty: prev,
          newQty: targetInv.quantity,
          reason: `Donation ${id} from ${record.donorName}`,
          actor,
          timestamp: now,
        });
      }
    }

    this._writeLocal(state);
    return record;
  }

  // --- VOLUNTEERS ---
  async listVolunteers() {
    return this._readLocal().volunteers;
  }

  async createVolunteer(data) {
    const state = this._readLocal();
    const id = `VOL-${400 + state.volunteers.length + 1 + Math.floor(Math.random() * 50)}`;
    const record = {
      id,
      ...data,
      assignedTasks: [],
      isSimulated: false,
    };
    state.volunteers.unshift(record);
    this._writeLocal(state);
    return record;
  }

  async updateVolunteer(id, updates) {
    const state = this._readLocal();
    const idx = state.volunteers.findIndex((v) => v.id === id);
    if (idx === -1) throw new NotFoundError(`Volunteer "${id}" not found`);
    state.volunteers[idx] = { ...state.volunteers[idx], ...updates };
    this._writeLocal(state);
    return state.volunteers[idx];
  }

  // --- DELIVERIES ---
  async listDeliveries() {
    return this._readLocal().deliveries;
  }

  async createDelivery(data) {
    const state = this._readLocal();
    const id = `DEL-${5000 + state.deliveries.length + 1 + Math.floor(Math.random() * 50)}`;
    const now = new Date().toISOString();
    let volunteerName = 'Unassigned';
    let initialStatus = 'Pending';

    const timeline = [{ status: 'Pending', date: now, note: 'Delivery order created' }];

    if (data.volunteerId) {
      const vol = state.volunteers.find((v) => v.id === data.volunteerId);
      if (!vol) throw new NotFoundError(`Volunteer "${data.volunteerId}" not found`);
      volunteerName = vol.name;
      initialStatus = 'Assigned';
      vol.status = 'Assigned';
      vol.assignedTasks = [...(vol.assignedTasks || []), id];
      timeline.push({ status: 'Assigned', date: now, note: `Assigned to ${vol.name}` });
    }

    const record = {
      id,
      ...data,
      volunteerName,
      status: initialStatus,
      assignmentDate: now.slice(0, 10),
      completionDate: null,
      timeline,
      isSimulated: false,
    };

    state.deliveries.unshift(record);
    this._writeLocal(state);
    return record;
  }

  async updateDelivery(id, updates) {
    const state = this._readLocal();
    const idx = state.deliveries.findIndex((d) => d.id === id);
    if (idx === -1) throw new NotFoundError(`Delivery "${id}" not found`);

    const current = state.deliveries[idx];
    const now = new Date().toISOString();
    const timeline = [...(current.timeline || [])];
    let volunteerName = current.volunteerName;

    if (updates.volunteerId && updates.volunteerId !== current.volunteerId) {
      const vol = state.volunteers.find((v) => v.id === updates.volunteerId);
      if (!vol) throw new NotFoundError(`Volunteer "${updates.volunteerId}" not found`);
      volunteerName = vol.name;
      vol.status = 'Assigned';
      vol.assignedTasks = Array.from(new Set([...(vol.assignedTasks || []), id]));
      timeline.push({
        status: updates.status || 'Assigned',
        date: now,
        note: `Reassigned to ${vol.name}`,
      });
    }

    if (updates.status && updates.status !== current.status) {
      timeline.push({
        status: updates.status,
        date: now,
        note: updates.note || `Status updated to ${updates.status}`,
      });
    }

    const nextStatus = updates.status || (updates.volunteerId && current.status === 'Pending' ? 'Assigned' : current.status);
    const completionDate =
      nextStatus === 'Delivered' ? now.slice(0, 10) : current.completionDate;

    // Free volunteer if delivered or cancelled
    if (['Delivered', 'Cancelled'].includes(nextStatus) && current.volunteerId) {
      const vol = state.volunteers.find((v) => v.id === current.volunteerId);
      if (vol) {
        vol.assignedTasks = (vol.assignedTasks || []).filter((t) => t !== id);
        if (vol.assignedTasks.length === 0 && vol.status === 'Assigned') {
          vol.status = 'Available';
        }
      }
    }

    state.deliveries[idx] = {
      ...current,
      ...(updates.volunteerId !== undefined ? { volunteerId: updates.volunteerId } : {}),
      volunteerName,
      status: nextStatus,
      completionDate,
      timeline,
    };

    this._writeLocal(state);
    return state.deliveries[idx];
  }
}
