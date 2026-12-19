import {
  analyzeDemand,
  generateAIInsights,
  generateDemandForecast,
} from '../algorithms/aiEngine.js';
import { RESOURCE_TYPES } from '../validators/index.js';

export function computeAnalytics(state, filters = {}) {
  const { startDate, endDate } = filters;
  const inDateRange = (dateStr) => {
    if (!dateStr) return true;
    if (startDate && dateStr < startDate) return false;
    if (endDate && dateStr > endDate) return false;
    return true;
  };

  const needs = state.needs.filter((n) => inDateRange(n.submissionDate));
  const donations = state.donations.filter((d) => inDateRange(d.date));
  const deliveries = state.deliveries.filter((d) => inDateRange(d.assignmentDate));
  const inventory = state.inventory || [];
  const volunteers = state.volunteers || [];

  const totalRequests = needs.length;
  const verifiedRequests = needs.filter((n) => n.verificationStatus === 'Verified').length;
  const fulfilledRequests = needs.filter((n) => n.status === 'Fulfilled').length;
  const pendingRequests = needs.filter((n) =>
    ['Pending', 'Under Review', 'Verified', 'Approved'].includes(n.status)
  ).length;

  const availableBlankets = inventory
    .filter((i) => i.resourceType === 'Blankets')
    .reduce((s, i) => s + i.quantity, 0);

  const availableWarmClothes = inventory
    .filter((i) => ['Jackets', 'Sweaters', 'Socks', 'Winter Kits'].includes(i.resourceType))
    .reduce((s, i) => s + i.quantity, 0);

  const pendingDeliveries = deliveries.filter((d) =>
    ['Pending', 'Assigned', 'In Transit'].includes(d.status)
  ).length;

  const completedDeliveries = deliveries.filter((d) => d.status === 'Delivered').length;
  const nonCancelledDeliveries = deliveries.filter((d) => d.status !== 'Cancelled').length;
  const deliverySuccessRate =
    nonCancelledDeliveries > 0
      ? Math.round((completedDeliveries / nonCancelledDeliveries) * 100)
      : 0;

  const totalResourcesDistributed = deliveries
    .filter((d) => d.status === 'Delivered')
    .reduce((s, d) => s + d.quantity, 0);

  const activeVolunteers = volunteers.filter((v) =>
    ['Available', 'Assigned', 'Busy'].includes(v.status)
  ).length;

  const totalDonations = donations.length;
  const totalDonatedUnits = donations.reduce((s, d) => s + d.quantity, 0);

  // Daily relief requests chart
  const dailyMap = new Map();
  for (const n of needs) {
    const day = n.submissionDate || 'Unknown';
    const cur = dailyMap.get(day) || { date: day, requests: 0, unitsRequested: 0 };
    cur.requests += 1;
    cur.unitsRequested += n.requiredQuantity;
    dailyMap.set(day, cur);
  }
  const dailyRequests = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // Resource demand vs stock comparison
  const demandAnalysis = analyzeDemand(state);
  const resourceComparison = demandAnalysis.byResource.map((r) => ({
    resourceType: r.resourceType,
    requested: r.totalRequested,
    available: r.availableQuantity,
    shortage: r.shortageQuantity,
  }));

  // Inventory distribution
  const inventoryDistribution = RESOURCE_TYPES.map((type) => ({
    name: type,
    value: inventory
      .filter((i) => i.resourceType === type)
      .reduce((s, i) => s + i.quantity, 0),
  }));

  // Donation trends
  const donationTrendMap = new Map();
  for (const d of donations) {
    const day = d.date || 'Unknown';
    const cur = donationTrendMap.get(day) || { date: day, quantity: 0, count: 0 };
    cur.quantity += d.quantity;
    cur.count += 1;
    donationTrendMap.set(day, cur);
  }
  const donationTrends = Array.from(donationTrendMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // Delivery status breakdown
  const deliveryStats = ['Pending', 'Assigned', 'In Transit', 'Delivered', 'Cancelled'].map(
    (status) => ({
      status,
      count: deliveries.filter((d) => d.status === status).length,
    })
  );

  // Regional distribution
  const regionMap = new Map();
  for (const n of needs) {
    const reg = n.region || 'Other';
    const cur = regionMap.get(reg) || {
      region: reg,
      requests: 0,
      requiredUnits: 0,
      fulfilledUnits: 0,
      beneficiaries: 0,
    };
    cur.requests += 1;
    cur.requiredUnits += n.requiredQuantity;
    cur.fulfilledUnits += n.fulfilledQuantity || 0;
    cur.beneficiaries += n.beneficiaries || 0;
    regionMap.set(reg, cur);
  }
  const regionalDistribution = Array.from(regionMap.values());

  const lowStockAlerts = inventory.filter((i) => i.quantity < i.minThreshold);
  const urgentVerifiedRequests = needs
    .filter(
      (n) =>
        n.verificationStatus === 'Verified' &&
        ['Critical', 'High'].includes(n.urgency) &&
        !['Fulfilled', 'Rejected'].includes(n.status)
    )
    .slice(0, 6);

  const insights = generateAIInsights(state);
  const forecast = generateDemandForecast(state);

  return {
    kpis: {
      totalRequests,
      verifiedRequests,
      fulfilledRequests,
      pendingRequests,
      availableBlankets,
      availableWarmClothes,
      pendingDeliveries,
      completedDeliveries,
      deliverySuccessRate,
      totalResourcesDistributed,
      activeVolunteers,
      totalDonations,
      totalDonatedUnits,
    },
    charts: {
      dailyRequests,
      resourceComparison,
      inventoryDistribution,
      donationTrends,
      deliveryStats,
      regionalDistribution,
    },
    lowStockAlerts,
    urgentVerifiedRequests,
    insights,
    demandAnalysis,
    forecast,
    recentActivity: (state.stockHistory || []).slice(0, 8),
  };
}
