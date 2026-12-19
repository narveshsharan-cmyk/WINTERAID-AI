import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  ScanCommand,
  GetCommand,
  PutCommand,
  UpdateCommand,
  TransactWriteCommand,
  BatchWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import { createSeedData, DISTRIBUTION_CENTERS, VOLUNTEER_HUBS } from '../data/seedData.js';
import { ConflictError, NotFoundError, ValidationError } from '../validators/index.js';

const TABLES = {
  needs: process.env.NEEDS_TABLE || 'WinterAidNeeds',
  inventory: process.env.INVENTORY_TABLE || 'WinterAidInventory',
  stockHistory: process.env.STOCK_HISTORY_TABLE || 'WinterAidStockHistory',
  allocations: process.env.ALLOCATIONS_TABLE || 'WinterAidAllocations',
  donations: process.env.DONATIONS_TABLE || 'WinterAidDonations',
  volunteers: process.env.VOLUNTEERS_TABLE || 'WinterAidVolunteers',
  deliveries: process.env.DELIVERIES_TABLE || 'WinterAidDeliveries',
};

/**
 * Production Amazon DynamoDB repository using AWS SDK v3 DynamoDBDocumentClient.
 * Uses ConditionExpression & TransactWriteCommand to prevent negative inventory
 * and guarantee atomic allocation approvals.
 */
export class DynamoRepository {
  constructor(options = {}) {
    this.storageMode = 'aws';
    if (options.docClient) {
      this.doc = options.docClient;
    } else {
      const client = new DynamoDBClient({
        region: process.env.AWS_REGION || 'us-east-1',
      });
      this.doc = DynamoDBDocumentClient.from(client, {
        marshallOptions: { removeUndefinedValues: true },
      });
    }
  }

  async _scanAll(tableName) {
    const items = [];
    let ExclusiveStartKey;
    do {
      const res = await this.doc.send(
        new ScanCommand({ TableName: tableName, ExclusiveStartKey })
      );
      if (res.Items) items.push(...res.Items);
      ExclusiveStartKey = res.LastEvaluatedKey;
    } while (ExclusiveStartKey);
    return items;
  }

  async getAllState() {
    const [needs, inventory, stockHistory, allocations, donations, volunteers, deliveries] =
      await Promise.all([
        this._scanAll(TABLES.needs),
        this._scanAll(TABLES.inventory),
        this._scanAll(TABLES.stockHistory),
        this._scanAll(TABLES.allocations),
        this._scanAll(TABLES.donations),
        this._scanAll(TABLES.volunteers),
        this._scanAll(TABLES.deliveries),
      ]);

    const seed = createSeedData();
    return {
      needs,
      inventory,
      stockHistory: stockHistory.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || '')),
      allocations,
      donations,
      volunteers,
      deliveries,
      historicalDemand: seed.historicalDemand,
      distributionCenters: DISTRIBUTION_CENTERS,
      volunteerHubs: VOLUNTEER_HUBS,
    };
  }

  async resetToSeed() {
    const seed = createSeedData();
    const batchInsert = async (tableName, items) => {
      for (let i = 0; i < items.length; i += 25) {
        const chunk = items.slice(i, i + 25);
        await this.doc.send(
          new BatchWriteCommand({
            RequestItems: {
              [tableName]: chunk.map((Item) => ({ PutRequest: { Item } })),
            },
          })
        );
      }
    };

    await Promise.all([
      batchInsert(TABLES.needs, seed.needs),
      batchInsert(TABLES.inventory, seed.inventory),
      batchInsert(TABLES.stockHistory, seed.stockHistory),
      batchInsert(TABLES.donations, seed.donations),
      batchInsert(TABLES.volunteers, seed.volunteers),
      batchInsert(TABLES.deliveries, seed.deliveries),
    ]);
    return seed;
  }

  // --- NEEDS ---
  async listNeeds() {
    return this._scanAll(TABLES.needs);
  }

  async getNeedById(id) {
    const res = await this.doc.send(
      new GetCommand({ TableName: TABLES.needs, Key: { id } })
    );
    if (!res.Item) throw new NotFoundError(`Relief request "${id}" not found`);
    return res.Item;
  }

  async createNeed(data) {
    const id = `REQ-${Date.now().toString().slice(-6)}`;
    const record = {
      id,
      ...data,
      fulfilledQuantity: 0,
      verificationStatus: data.verificationStatus || 'Pending',
      status: data.status || 'Pending',
      submissionDate: new Date().toISOString().slice(0, 10),
      isSimulated: false,
    };
    await this.doc.send(new PutCommand({ TableName: TABLES.needs, Item: record }));
    return record;
  }

  async updateNeed(id, updates) {
    const existing = await this.getNeedById(id);
    const updated = { ...existing, ...updates };
    if (updated.fulfilledQuantity >= updated.requiredQuantity && updated.status !== 'Rejected') {
      updated.status = 'Fulfilled';
    }
    await this.doc.send(new PutCommand({ TableName: TABLES.needs, Item: updated }));
    return updated;
  }

  // --- INVENTORY ---
  async listInventory() {
    return this._scanAll(TABLES.inventory);
  }

  async listStockHistory() {
    const items = await this._scanAll(TABLES.stockHistory);
    return items.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
  }

  async createInventoryItem(data, actor = 'System') {
    const id = `INV-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();
    const record = { id, ...data, lastUpdated: now, isSimulated: false };
    const historyEntry = {
      id: `SH-${Date.now()}`,
      inventoryId: id,
      resourceType: record.resourceType,
      delta: record.quantity,
      previousQty: 0,
      newQty: record.quantity,
      reason: `Initial stock added: ${record.itemName}`,
      actor,
      timestamp: now,
    };

    await this.doc.send(
      new TransactWriteCommand({
        TransactItems: [
          { Put: { TableName: TABLES.inventory, Item: record } },
          { Put: { TableName: TABLES.stockHistory, Item: historyEntry } },
        ],
      })
    );
    return record;
  }

  async updateInventoryItem(id, updates, actor = 'System') {
    const res = await this.doc.send(
      new GetCommand({ TableName: TABLES.inventory, Key: { id } })
    );
    if (!res.Item) throw new NotFoundError(`Inventory item "${id}" not found`);

    const current = res.Item;
    const now = new Date().toISOString();
    let newQty = current.quantity;
    if (updates.delta !== undefined) newQty = current.quantity + updates.delta;
    else if (updates.quantity !== undefined) newQty = updates.quantity;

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

    const transactItems = [
      {
        Put: {
          TableName: TABLES.inventory,
          Item: updated,
          ConditionExpression: 'quantity = :expectedQty',
          ExpressionAttributeValues: { ':expectedQty': current.quantity },
        },
      },
    ];

    if (delta !== 0) {
      transactItems.push({
        Put: {
          TableName: TABLES.stockHistory,
          Item: {
            id: `SH-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            inventoryId: id,
            resourceType: current.resourceType,
            delta,
            previousQty: current.quantity,
            newQty,
            reason: updates.reason || 'Stock adjustment',
            actor,
            timestamp: now,
          },
        },
      });
    }

    await this.doc.send(new TransactWriteCommand({ TransactItems: transactItems }));
    return updated;
  }

  // --- ALLOCATIONS ---
  async listAllocations() {
    return this._scanAll(TABLES.allocations);
  }

  async saveAllocationRecommendations(recommendations) {
    for (let i = 0; i < recommendations.length; i += 25) {
      const chunk = recommendations.slice(i, i + 25);
      await this.doc.send(
        new BatchWriteCommand({
          RequestItems: {
            [TABLES.allocations]: chunk.map((Item) => ({ PutRequest: { Item } })),
          },
        })
      );
    }
    return this.listAllocations();
  }

  async decideAllocation(allocationId, decision, actor = 'Administrator') {
    if (!['Approved', 'Rejected'].includes(decision)) {
      throw new ValidationError('decision must be Approved or Rejected');
    }
    const allocRes = await this.doc.send(
      new GetCommand({ TableName: TABLES.allocations, Key: { id: allocationId } })
    );
    if (!allocRes.Item) throw new NotFoundError(`Allocation "${allocationId}" not found`);
    const alloc = allocRes.Item;
    if (alloc.status !== 'Pending') {
      throw new ConflictError(`Allocation "${allocationId}" has already been ${alloc.status}`);
    }

    const now = new Date().toISOString();
    if (decision === 'Rejected') {
      const rejected = { ...alloc, status: 'Rejected', decidedBy: actor, decidedAt: now };
      await this.doc.send(
        new PutCommand({
          TableName: TABLES.allocations,
          Item: rejected,
          ConditionExpression: '#st = :pending',
          ExpressionAttributeNames: { '#st': 'status' },
          ExpressionAttributeValues: { ':pending': 'Pending' },
        })
      );
      return rejected;
    }

    const inventory = await this.listInventory();
    const matching = inventory.filter(
      (i) => i.resourceType === alloc.resourceType && i.quantity > 0
    );
    const totalAvail = matching.reduce((s, i) => s + i.quantity, 0);
    if (totalAvail < alloc.recommendedQuantity) {
      throw new ConflictError(
        `Cannot approve allocation: available ${alloc.resourceType} (${totalAvail}) is less than recommended (${alloc.recommendedQuantity})`
      );
    }

    const transactItems = [];
    let remaining = alloc.recommendedQuantity;
    for (const item of matching) {
      if (remaining <= 0) break;
      const deduct = Math.min(item.quantity, remaining);
      remaining -= deduct;
      transactItems.push({
        Update: {
          TableName: TABLES.inventory,
          Key: { id: item.id },
          UpdateExpression: 'SET quantity = quantity - :d, lastUpdated = :now',
          ConditionExpression: 'quantity >= :d',
          ExpressionAttributeValues: { ':d': deduct, ':now': now },
        },
      });
      transactItems.push({
        Put: {
          TableName: TABLES.stockHistory,
          Item: {
            id: `SH-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            inventoryId: item.id,
            resourceType: item.resourceType,
            delta: -deduct,
            previousQty: item.quantity,
            newQty: item.quantity - deduct,
            reason: `Smart Allocation ${alloc.id} approved for ${alloc.location}`,
            actor,
            timestamp: now,
          },
        },
      });
    }

    const need = await this.getNeedById(alloc.needId);
    const newFulfilled = Math.min(
      need.requiredQuantity,
      (need.fulfilledQuantity || 0) + alloc.recommendedQuantity
    );
    const nextNeedStatus = newFulfilled >= need.requiredQuantity ? 'Fulfilled' : 'Approved';
    transactItems.push({
      Update: {
        TableName: TABLES.needs,
        Key: { id: need.id },
        UpdateExpression: 'SET fulfilledQuantity = :fq, #st = :st',
        ExpressionAttributeNames: { '#st': 'status' },
        ExpressionAttributeValues: { ':fq': newFulfilled, ':st': nextNeedStatus },
      },
    });

    const approved = { ...alloc, status: 'Approved', decidedBy: actor, decidedAt: now };
    transactItems.push({
      Put: {
        TableName: TABLES.allocations,
        Item: approved,
        ConditionExpression: '#st = :pending',
        ExpressionAttributeNames: { '#st': 'status' },
        ExpressionAttributeValues: { ':pending': 'Pending' },
      },
    });

    await this.doc.send(new TransactWriteCommand({ TransactItems: transactItems }));
    return approved;
  }

  // --- DONATIONS ---
  async listDonations() {
    return this._scanAll(TABLES.donations);
  }

  async createDonation(data, actor = 'System') {
    const id = `DON-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();
    const record = { id, ...data, isSimulated: false };
    const transactItems = [{ Put: { TableName: TABLES.donations, Item: record } }];

    if (['Received', 'Verified'].includes(record.status)) {
      const inv = await this.listInventory();
      const target = record.inventoryItemId
        ? inv.find((i) => i.id === record.inventoryItemId)
        : inv.find((i) => i.resourceType === record.category);
      if (target) {
        record.inventoryItemId = target.id;
        transactItems.push({
          Update: {
            TableName: TABLES.inventory,
            Key: { id: target.id },
            UpdateExpression: 'SET quantity = quantity + :q, lastUpdated = :now',
            ExpressionAttributeValues: { ':q': record.quantity, ':now': now },
          },
        });
        transactItems.push({
          Put: {
            TableName: TABLES.stockHistory,
            Item: {
              id: `SH-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              inventoryId: target.id,
              resourceType: target.resourceType,
              delta: record.quantity,
              previousQty: target.quantity,
              newQty: target.quantity + record.quantity,
              reason: `Donation ${id} from ${record.donorName}`,
              actor,
              timestamp: now,
            },
          },
        });
      }
    }

    await this.doc.send(new TransactWriteCommand({ TransactItems: transactItems }));
    return record;
  }

  // --- VOLUNTEERS ---
  async listVolunteers() {
    return this._scanAll(TABLES.volunteers);
  }

  async createVolunteer(data) {
    const id = `VOL-${Date.now().toString().slice(-6)}`;
    const record = { id, ...data, assignedTasks: [], isSimulated: false };
    await this.doc.send(new PutCommand({ TableName: TABLES.volunteers, Item: record }));
    return record;
  }

  async updateVolunteer(id, updates) {
    const res = await this.doc.send(
      new GetCommand({ TableName: TABLES.volunteers, Key: { id } })
    );
    if (!res.Item) throw new NotFoundError(`Volunteer "${id}" not found`);
    const updated = { ...res.Item, ...updates };
    await this.doc.send(new PutCommand({ TableName: TABLES.volunteers, Item: updated }));
    return updated;
  }

  // --- DELIVERIES ---
  async listDeliveries() {
    return this._scanAll(TABLES.deliveries);
  }

  async createDelivery(data) {
    const id = `DEL-${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();
    let volunteerName = 'Unassigned';
    let initialStatus = 'Pending';
    const timeline = [{ status: 'Pending', date: now, note: 'Delivery order created' }];

    if (data.volunteerId) {
      const volRes = await this.doc.send(
        new GetCommand({ TableName: TABLES.volunteers, Key: { id: data.volunteerId } })
      );
      if (!volRes.Item) throw new NotFoundError(`Volunteer "${data.volunteerId}" not found`);
      const vol = volRes.Item;
      volunteerName = vol.name;
      initialStatus = 'Assigned';
      timeline.push({ status: 'Assigned', date: now, note: `Assigned to ${vol.name}` });
      await this.updateVolunteer(vol.id, {
        status: 'Assigned',
        assignedTasks: [...(vol.assignedTasks || []), id],
      });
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
    await this.doc.send(new PutCommand({ TableName: TABLES.deliveries, Item: record }));
    return record;
  }

  async updateDelivery(id, updates) {
    const res = await this.doc.send(
      new GetCommand({ TableName: TABLES.deliveries, Key: { id } })
    );
    if (!res.Item) throw new NotFoundError(`Delivery "${id}" not found`);

    const current = res.Item;
    const now = new Date().toISOString();
    const timeline = [...(current.timeline || [])];
    let volunteerName = current.volunteerName;

    if (updates.volunteerId && updates.volunteerId !== current.volunteerId) {
      const volRes = await this.doc.send(
        new GetCommand({ TableName: TABLES.volunteers, Key: { id: updates.volunteerId } })
      );
      if (!volRes.Item) throw new NotFoundError(`Volunteer "${updates.volunteerId}" not found`);
      const vol = volRes.Item;
      volunteerName = vol.name;
      await this.updateVolunteer(vol.id, {
        status: 'Assigned',
        assignedTasks: Array.from(new Set([...(vol.assignedTasks || []), id])),
      });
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

    const nextStatus =
      updates.status ||
      (updates.volunteerId && current.status === 'Pending' ? 'Assigned' : current.status);
    const completionDate = nextStatus === 'Delivered' ? now.slice(0, 10) : current.completionDate;

    const updated = {
      ...current,
      ...(updates.volunteerId !== undefined ? { volunteerId: updates.volunteerId } : {}),
      volunteerName,
      status: nextStatus,
      completionDate,
      timeline,
    };

    await this.doc.send(new PutCommand({ TableName: TABLES.deliveries, Item: updated }));
    return updated;
  }
}
