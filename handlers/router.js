import {
  analyzeDemand,
  generateAIInsights,
  generateDemandForecast,
  generateSmartAllocations,
} from '../algorithms/aiEngine.js';
import { computeAnalytics } from '../services/analyticsService.js';
import { answerReliefQuestion } from '../services/assistantService.js';
import {
  AuthorizationError,
  extractRole,
  requireRole,
  validateDeliveryCreate,
  validateDeliveryUpdate,
  validateDonationInput,
  validateInventoryCreate,
  validateInventoryUpdate,
  validateNeedInput,
  validateVolunteerInput,
} from '../validators/index.js';

/**
 * Framework-agnostic request router used by both local Node HTTP server
 * and AWS Lambda API Gateway proxy handler.
 */
export async function handleApiRequest({ method, path, query = {}, body = null, headers = {}, repo }) {
  try {
    const cleanPath = path.replace(/^\/api/, '') || '/';
    const role = extractRole(headers);

    // Health check
    if (method === 'GET' && cleanPath === '/health') {
      return { statusCode: 200, body: { status: 'ok', service: 'WINTERAID AI API', mode: repo.storageMode } };
    }

    // Map & Reference Data
    if (method === 'GET' && cleanPath === '/map-data') {
      const state = await repo.getAllState();
      return {
        statusCode: 200,
        body: {
          needs: state.needs,
          distributionCenters: state.distributionCenters || [],
          volunteerHubs: state.volunteerHubs || [],
          deliveries: state.deliveries,
        },
      };
    }

    // Demo Seed / Reset (Administrator only)
    if (method === 'POST' && cleanPath === '/demo/reset') {
      requireRole(role, ['Administrator']);
      const seeded = await repo.resetToSeed();
      return { statusCode: 200, body: { message: 'Demo data reset successfully', counts: { needs: seeded.needs.length, inventory: seeded.inventory.length } } };
    }

    // --- NEEDS ---
    if (method === 'GET' && cleanPath === '/needs') {
      const needs = await repo.listNeeds();
      return { statusCode: 200, body: needs };
    }
    if (method === 'POST' && cleanPath === '/needs') {
      requireRole(role, ['Administrator', 'NGO Manager']);
      const clean = validateNeedInput(body, false);
      const created = await repo.createNeed(clean);
      return { statusCode: 201, body: created };
    }
    const needMatch = cleanPath.match(/^\/needs\/([^/]+)$/);
    if (needMatch) {
      const id = decodeURIComponent(needMatch[1]);
      if (method === 'GET') {
        const need = await repo.getNeedById(id);
        return { statusCode: 200, body: need };
      }
      if (method === 'PUT') {
        const clean = validateNeedInput(body, true);
        // Only Administrator can verify or reject
        if (clean.verificationStatus || clean.status === 'Rejected') {
          requireRole(role, ['Administrator']);
        } else {
          requireRole(role, ['Administrator', 'NGO Manager']);
        }
        const updated = await repo.updateNeed(id, clean);
        return { statusCode: 200, body: updated };
      }
    }

    // --- INVENTORY ---
    if (method === 'GET' && cleanPath === '/inventory') {
      const items = await repo.listInventory();
      const history = await repo.listStockHistory();
      return { statusCode: 200, body: { items, history } };
    }
    if (method === 'POST' && cleanPath === '/inventory') {
      requireRole(role, ['Administrator', 'NGO Manager']);
      const clean = validateInventoryCreate(body);
      const created = await repo.createInventoryItem(clean, role);
      return { statusCode: 201, body: created };
    }
    const invMatch = cleanPath.match(/^\/inventory\/([^/]+)$/);
    if (invMatch && method === 'PUT') {
      const id = decodeURIComponent(invMatch[1]);
      const clean = validateInventoryUpdate(body);
      // Removing stock requires Administrator authorization
      if ((clean.delta !== undefined && clean.delta < 0) || clean.quantity !== undefined) {
        requireRole(role, ['Administrator', 'NGO Manager']);
        if (clean.delta !== undefined && clean.delta < 0) {
          requireRole(role, ['Administrator']);
        }
      } else {
        requireRole(role, ['Administrator', 'NGO Manager']);
      }
      const updated = await repo.updateInventoryItem(id, clean, role);
      return { statusCode: 200, body: updated };
    }

    // --- ALLOCATIONS ---
    if (method === 'GET' && cleanPath === '/allocations') {
      const state = await repo.getAllState();
      const demandAnalysis = analyzeDemand(state);
      const insights = generateAIInsights(state);
      return {
        statusCode: 200,
        body: {
          allocations: state.allocations,
          demandAnalysis,
          insights,
        },
      };
    }
    if (method === 'POST' && cleanPath === '/allocations') {
      requireRole(role, ['Administrator', 'NGO Manager']);
      const state = await repo.getAllState();
      const recommendations = generateSmartAllocations(state);
      const saved = await repo.saveAllocationRecommendations(recommendations);
      return { statusCode: 201, body: saved };
    }
    const allocDecisionMatch = cleanPath.match(/^\/allocations\/([^/]+)\/decision$/);
    if (allocDecisionMatch && method === 'POST') {
      requireRole(role, ['Administrator']);
      const id = decodeURIComponent(allocDecisionMatch[1]);
      const updated = await repo.decideAllocation(id, body?.decision, role);
      return { statusCode: 200, body: updated };
    }

    // --- DONATIONS ---
    if (method === 'GET' && cleanPath === '/donations') {
      const donations = await repo.listDonations();
      return { statusCode: 200, body: donations };
    }
    if (method === 'POST' && cleanPath === '/donations') {
      requireRole(role, ['Administrator', 'NGO Manager']);
      const clean = validateDonationInput(body);
      const created = await repo.createDonation(clean, role);
      return { statusCode: 201, body: created };
    }

    // --- VOLUNTEERS ---
    if (method === 'GET' && cleanPath === '/volunteers') {
      const volunteers = await repo.listVolunteers();
      return { statusCode: 200, body: volunteers };
    }
    if (method === 'POST' && cleanPath === '/volunteers') {
      requireRole(role, ['Administrator', 'NGO Manager']);
      const clean = validateVolunteerInput(body, false);
      const created = await repo.createVolunteer(clean);
      return { statusCode: 201, body: created };
    }
    const volMatch = cleanPath.match(/^\/volunteers\/([^/]+)$/);
    if (volMatch && method === 'PUT') {
      requireRole(role, ['Administrator', 'NGO Manager']);
      const id = decodeURIComponent(volMatch[1]);
      const clean = validateVolunteerInput(body, true);
      const updated = await repo.updateVolunteer(id, clean);
      return { statusCode: 200, body: updated };
    }

    // --- DELIVERIES ---
    if (method === 'GET' && cleanPath === '/deliveries') {
      const deliveries = await repo.listDeliveries();
      return { statusCode: 200, body: deliveries };
    }
    if (method === 'POST' && cleanPath === '/deliveries') {
      requireRole(role, ['Administrator', 'NGO Manager']);
      const clean = validateDeliveryCreate(body);
      const created = await repo.createDelivery(clean);
      return { statusCode: 201, body: created };
    }
    const delMatch = cleanPath.match(/^\/deliveries\/([^/]+)$/);
    if (delMatch && method === 'PUT') {
      const id = decodeURIComponent(delMatch[1]);
      const clean = validateDeliveryUpdate(body);
      // Volunteers may update delivery status for active transit/delivery
      if (role === 'Volunteer') {
        if (clean.volunteerId !== undefined) {
          throw new AuthorizationError('Volunteers cannot reassign deliveries');
        }
        if (clean.status && !['In Transit', 'Delivered'].includes(clean.status)) {
          throw new AuthorizationError('Volunteers can only mark deliveries In Transit or Delivered');
        }
      }
      const updated = await repo.updateDelivery(id, clean);
      return { statusCode: 200, body: updated };
    }

    // --- ANALYTICS & FORECAST ---
    if (method === 'GET' && cleanPath === '/analytics') {
      const state = await repo.getAllState();
      const analytics = computeAnalytics(state, {
        startDate: query.startDate,
        endDate: query.endDate,
      });
      return { statusCode: 200, body: analytics };
    }
    if (method === 'GET' && cleanPath === '/forecast') {
      const state = await repo.getAllState();
      const forecast = generateDemandForecast(state);
      return { statusCode: 200, body: forecast };
    }

    // --- AI RELIEF ASSISTANT (Read-only advisory) ---
    if (method === 'POST' && cleanPath === '/assistant') {
      const state = await repo.getAllState();
      const result = await answerReliefQuestion(body?.question, state);
      return { statusCode: 200, body: result };
    }

    return { statusCode: 404, body: { error: `Route ${method} ${cleanPath} not found` } };
  } catch (err) {
    const statusCode = err.statusCode || 500;
    return {
      statusCode,
      body: {
        error: err.message || 'Internal Server Error',
        type: err.name || 'Error',
      },
    };
  }
}
