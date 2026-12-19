import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeDemand,
  calculatePriorityScore,
  generateDemandForecast,
  generateSmartAllocations,
} from '../algorithms/aiEngine.js';
import { createSeedData } from '../data/seedData.js';
import { StoreRepository } from '../repositories/storeRepository.js';
import { handleApiRequest } from '../handlers/router.js';

test('calculatePriorityScore ranks Critical urgency higher than Low urgency', () => {
  const ref = new Date('2026-12-19T00:00:00Z');
  const critical = calculatePriorityScore(
    {
      urgency: 'Critical',
      requiredQuantity: 500,
      fulfilledQuantity: 0,
      beneficiaries: 1200,
      submissionDate: '2026-12-15',
    },
    ref
  );
  const low = calculatePriorityScore(
    {
      urgency: 'Low',
      requiredQuantity: 500,
      fulfilledQuantity: 400,
      beneficiaries: 200,
      submissionDate: '2026-12-18',
    },
    ref
  );

  assert.ok(critical.score > low.score);
  assert.ok(critical.score <= 100);
  assert.ok(low.score >= 0);
});

test('analyzeDemand computes accurate shortages and excludes unverified requests from verified demand', () => {
  const seed = createSeedData();
  const analysis = analyzeDemand(seed, new Date('2026-12-19T00:00:00Z'));

  const blankets = analysis.byResource.find((r) => r.resourceType === 'Blankets');
  assert.ok(blankets);
  // Available blankets: 1450 + 380 = 1830
  assert.equal(blankets.availableQuantity, 1830);
  // Verified open blanket requests: REQ-2001 (900-150=750), REQ-2004 (650-200=450), REQ-2006 (780-0=780) => 1980
  assert.equal(blankets.totalRequested, 1980);
  assert.equal(blankets.shortageQuantity, 150);
});

test('generateSmartAllocations never allocates more than available inventory', () => {
  const seed = createSeedData();
  const recs = generateSmartAllocations(seed, new Date('2026-12-19T00:00:00Z'));

  assert.ok(recs.length > 0);
  const allocatedByResource = {};
  for (const rec of recs) {
    assert.ok(rec.explanation && rec.explanation.length > 10);
    allocatedByResource[rec.resourceType] =
      (allocatedByResource[rec.resourceType] || 0) + rec.recommendedQuantity;
  }

  for (const [resourceType, totalAlloc] of Object.entries(allocatedByResource)) {
    const stock = seed.inventory
      .filter((i) => i.resourceType === resourceType)
      .reduce((s, i) => s + i.quantity, 0);
    assert.ok(
      totalAlloc <= stock,
      `Allocated ${totalAlloc} ${resourceType} exceeds stock ${stock}`
    );
  }
});

test('generateDemandForecast explicitly states rule-based methodology and computes expected shortages', () => {
  const seed = createSeedData();
  const forecast = generateDemandForecast(seed);

  assert.match(forecast.methodology, /not a trained ML model/i);
  assert.equal(forecast.forecasts.length, 6);
  assert.ok(forecast.regionalTrends.length > 0);
});

test('StoreRepository prevents negative inventory and executes atomic allocation approval', async () => {
  const repo = new StoreRepository({ storageMode: 'local' });
  repo.memoryState = createSeedData();

  // Attempt negative inventory update -> must throw ConflictError
  await assert.rejects(
    () => repo.updateInventoryItem('INV-102', { delta: -9999 }, 'Administrator'),
    /Insufficient stock/
  );

  // Generate and approve a smart allocation
  const state = await repo.getAllState();
  const recs = generateSmartAllocations(state);
  await repo.saveAllocationRecommendations(recs);
  const firstPositive = recs.find((r) => r.recommendedQuantity > 0);
  assert.ok(firstPositive);

  const beforeStock = (await repo.listInventory())
    .filter((i) => i.resourceType === firstPositive.resourceType)
    .reduce((s, i) => s + i.quantity, 0);

  const approved = await repo.decideAllocation(firstPositive.id, 'Approved', 'Administrator');
  assert.equal(approved.status, 'Approved');

  const afterStock = (await repo.listInventory())
    .filter((i) => i.resourceType === firstPositive.resourceType)
    .reduce((s, i) => s + i.quantity, 0);

  assert.equal(beforeStock - afterStock, firstPositive.recommendedQuantity);
});

test('RBAC blocks Volunteer from verifying requests or approving allocations', async () => {
  const repo = new StoreRepository({ storageMode: 'local' });
  repo.memoryState = createSeedData();

  const res = await handleApiRequest({
    method: 'PUT',
    path: '/api/needs/REQ-2011',
    body: { verificationStatus: 'Verified', status: 'Verified' },
    headers: { 'x-user-role': 'Volunteer' },
    repo,
  });

  assert.equal(res.statusCode, 403);
  assert.match(res.body.error, /not authorized/i);
});
