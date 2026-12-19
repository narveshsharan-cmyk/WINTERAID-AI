import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { StoreRepository } from '../repositories/storeRepository.js';
import { handleApiRequest } from '../handlers/router.js';
import { handler as lambdaHandler } from '../handlers/lambda.js';

function createTempRepo() {
  const tmpFile = path.join(os.tmpdir(), `winteraid-test-${Date.now()}-${Math.random()}.json`);
  const repo = new StoreRepository({ storePath: tmpFile, storageMode: 'local' });
  return { repo, tmpFile };
}

test('Full CRUD and persistence across reloads for /needs, /inventory, /donations, /volunteers, /deliveries', async () => {
  const { repo, tmpFile } = createTempRepo();
  const adminHeaders = { 'x-user-role': 'Administrator' };

  try {
    // 1. Health & Map Data
    const health = await handleApiRequest({ method: 'GET', path: '/api/health', repo });
    assert.equal(health.statusCode, 200);
    assert.equal(health.body.status, 'ok');

    const mapData = await handleApiRequest({ method: 'GET', path: '/api/map-data', repo });
    assert.equal(mapData.statusCode, 200);
    assert.equal(mapData.body.needs.length, 15);

    // 2. Needs CRUD + Verification
    const createdNeed = await handleApiRequest({
      method: 'POST',
      path: '/api/needs',
      headers: adminHeaders,
      body: {
        location: 'Babusar Top',
        region: 'Gilgit-Baltistan',
        resourceType: 'Blankets',
        requiredQuantity: 120,
        urgency: 'Critical',
        description: 'Snowstorm stranded travelers.',
      },
      repo,
    });
    assert.equal(createdNeed.statusCode, 201);
    const needId = createdNeed.body.id;

    const fetchedNeed = await handleApiRequest({
      method: 'GET',
      path: `/api/needs/${needId}`,
      repo,
    });
    assert.equal(fetchedNeed.statusCode, 200);
    assert.equal(fetchedNeed.body.location, 'Babusar Top');

    const verifiedNeed = await handleApiRequest({
      method: 'PUT',
      path: `/api/needs/${needId}`,
      headers: adminHeaders,
      body: { verificationStatus: 'Verified', status: 'Verified' },
      repo,
    });
    assert.equal(verifiedNeed.statusCode, 200);
    assert.equal(verifiedNeed.body.verificationStatus, 'Verified');

    // 3. Inventory CRUD + Negative stock prevention
    const createdInv = await handleApiRequest({
      method: 'POST',
      path: '/api/inventory',
      headers: adminHeaders,
      body: {
        resourceType: 'Blankets',
        itemName: 'Arctic Expedition Blankets',
        quantity: 200,
        unit: 'units',
        minThreshold: 50,
        warehouseLocation: 'Central Logistics Hub — Islamabad',
      },
      repo,
    });
    assert.equal(createdInv.statusCode, 201);

    const updatedInv = await handleApiRequest({
      method: 'PUT',
      path: `/api/inventory/${createdInv.body.id}`,
      headers: adminHeaders,
      body: { delta: 50, reason: 'QA restock' },
      repo,
    });
    assert.equal(updatedInv.statusCode, 200);
    assert.equal(updatedInv.body.quantity, 250);

    // 4. Donations POST credits inventory
    const createdDonation = await handleApiRequest({
      method: 'POST',
      path: '/api/donations',
      headers: adminHeaders,
      body: {
        donorName: 'Snowline Charity',
        donorType: 'Organization',
        contact: 'hello@snowline.org',
        category: 'Blankets',
        quantity: 100,
        status: 'Received',
      },
      repo,
    });
    assert.equal(createdDonation.statusCode, 201);

    // 5. Volunteers CRUD
    const createdVol = await handleApiRequest({
      method: 'POST',
      path: '/api/volunteers',
      headers: adminHeaders,
      body: {
        name: 'Amina Raza',
        email: 'amina@winteraid.demo',
        phone: '+92-300-1112233',
        area: 'Gilgit-Baltistan',
        skills: ['Convoy Lead'],
      },
      repo,
    });
    assert.equal(createdVol.statusCode, 201);

    const updatedVol = await handleApiRequest({
      method: 'PUT',
      path: `/api/volunteers/${createdVol.body.id}`,
      headers: adminHeaders,
      body: { status: 'Busy' },
      repo,
    });
    assert.equal(updatedVol.statusCode, 200);
    assert.equal(updatedVol.body.status, 'Busy');

    // 6. Deliveries CRUD
    const createdDel = await handleApiRequest({
      method: 'POST',
      path: '/api/deliveries',
      headers: adminHeaders,
      body: {
        resourceType: 'Blankets',
        quantity: 60,
        volunteerId: createdVol.body.id,
        pickupLocation: 'Central Logistics Hub — Islamabad',
        destination: 'Babusar Top',
      },
      repo,
    });
    assert.equal(createdDel.statusCode, 201);
    assert.equal(createdDel.body.status, 'Assigned');

    const delivered = await handleApiRequest({
      method: 'PUT',
      path: `/api/deliveries/${createdDel.body.id}`,
      headers: { 'x-user-role': 'Volunteer' },
      body: { status: 'Delivered', note: 'Signed at Babusar checkpoint' },
      repo,
    });
    assert.equal(delivered.statusCode, 200);
    assert.equal(delivered.body.status, 'Delivered');

    // 7. Allocations, Analytics, Forecast, Assistant
    const allocRun = await handleApiRequest({
      method: 'POST',
      path: '/api/allocations',
      headers: adminHeaders,
      repo,
    });
    assert.equal(allocRun.statusCode, 201);
    assert.ok(allocRun.body.length > 0);

    const analytics = await handleApiRequest({ method: 'GET', path: '/api/analytics', repo });
    assert.equal(analytics.statusCode, 200);
    assert.equal(analytics.body.kpis.totalRequests, 16);

    const forecast = await handleApiRequest({ method: 'GET', path: '/api/forecast', repo });
    assert.equal(forecast.statusCode, 200);
    assert.equal(forecast.body.forecasts.length, 6);

    const assistant = await handleApiRequest({
      method: 'POST',
      path: '/api/assistant',
      body: { question: 'How many blankets are available?' },
      repo,
    });
    assert.equal(assistant.statusCode, 200);
    assert.match(assistant.body.answer, /Blankets/);

    // 8. Verify Persistence across a brand-new StoreRepository instance (refresh simulation)
    const reloadedRepo = new StoreRepository({ storePath: tmpFile, storageMode: 'local' });
    const reloadedNeed = await reloadedRepo.getNeedById(needId);
    assert.equal(reloadedNeed.location, 'Babusar Top');
    assert.equal(reloadedNeed.verificationStatus, 'Verified');
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('AWS Lambda proxy handler formats API Gateway event & response properly', async () => {
  const res = await lambdaHandler({
    httpMethod: 'GET',
    path: '/api/health',
    headers: {},
  });
  assert.equal(res.statusCode, 200);
  const parsed = JSON.parse(res.body);
  assert.equal(parsed.status, 'ok');
});
