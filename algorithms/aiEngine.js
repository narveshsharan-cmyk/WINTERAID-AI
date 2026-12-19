import { RESOURCE_TYPES } from '../validators/index.js';

const URGENCY_WEIGHTS = {
  Critical: 40,
  High: 28,
  Medium: 16,
  Low: 8,
};

/**
 * Compute transparent priority score (0 - 100) for a relief request.
 * Formula:
 *   Urgency Weight (8..40)
 * + Unmet Ratio Score (0..30)
 * + Beneficiary Scale Score (0..20)
 * + Wait Time Score (0..10)
 */
export function calculatePriorityScore(need, referenceDate = new Date()) {
  const urgencyScore = URGENCY_WEIGHTS[need.urgency] ?? 10;
  const remaining = Math.max(0, (need.requiredQuantity || 0) - (need.fulfilledQuantity || 0));
  const unmetRatio = need.requiredQuantity > 0 ? remaining / need.requiredQuantity : 0;
  const unmetScore = Math.round(unmetRatio * 30);

  const beneficiaries = need.beneficiaries || remaining;
  const beneficiaryScore = Math.min(20, Math.round((beneficiaries / 1500) * 20));

  const subDate = need.submissionDate ? new Date(need.submissionDate) : referenceDate;
  const ageDays = Math.max(0, Math.floor((referenceDate - subDate) / (1000 * 60 * 60 * 24)));
  const waitScore = Math.min(10, ageDays * 2);

  const total = Math.min(100, urgencyScore + unmetScore + beneficiaryScore + waitScore);

  return {
    score: total,
    breakdown: {
      urgencyScore,
      unmetScore,
      beneficiaryScore,
      waitScore,
    },
  };
}

/**
 * A. Demand Analysis across all resource categories and verified requests.
 */
export function analyzeDemand(state, referenceDate = new Date()) {
  const { needs = [], inventory = [] } = state;

  const verifiedActiveNeeds = needs.filter(
    (n) =>
      n.verificationStatus === 'Verified' &&
      !['Rejected', 'Fulfilled'].includes(n.status)
  );

  const allActiveNeeds = needs.filter((n) => !['Rejected', 'Fulfilled'].includes(n.status));

  const byResource = RESOURCE_TYPES.map((resourceType) => {
    const matchingNeeds = verifiedActiveNeeds.filter((n) => n.resourceType === resourceType);
    const totalRequested = matchingNeeds.reduce(
      (sum, n) => sum + Math.max(0, n.requiredQuantity - (n.fulfilledQuantity || 0)),
      0
    );
    const totalGrossRequested = needs
      .filter((n) => n.resourceType === resourceType && n.status !== 'Rejected')
      .reduce((sum, n) => sum + n.requiredQuantity, 0);
    const totalFulfilled = needs
      .filter((n) => n.resourceType === resourceType && n.status !== 'Rejected')
      .reduce((sum, n) => sum + (n.fulfilledQuantity || 0), 0);

    const availableQuantity = inventory
      .filter((i) => i.resourceType === resourceType)
      .reduce((sum, i) => sum + i.quantity, 0);

    const shortageQuantity = Math.max(0, totalRequested - availableQuantity);
    const fulfillmentPercentage =
      totalGrossRequested > 0
        ? Math.min(100, Math.round((totalFulfilled / totalGrossRequested) * 100))
        : 100;

    const avgPriorityScore =
      matchingNeeds.length > 0
        ? Math.round(
            matchingNeeds.reduce(
              (sum, n) => sum + calculatePriorityScore(n, referenceDate).score,
              0
            ) / matchingNeeds.length
          )
        : 0;

    return {
      resourceType,
      verifiedOpenRequests: matchingNeeds.length,
      totalRequested,
      availableQuantity,
      shortageQuantity,
      fulfillmentPercentage,
      priorityScore: avgPriorityScore,
      status:
        shortageQuantity > 0
          ? 'Shortage'
          : availableQuantity < totalRequested * 1.2
          ? 'Tight'
          : 'Sufficient',
    };
  });

  const rankedNeeds = verifiedActiveNeeds
    .map((need) => {
      const remainingNeed = Math.max(0, need.requiredQuantity - (need.fulfilledQuantity || 0));
      const { score, breakdown } = calculatePriorityScore(need, referenceDate);
      return {
        ...need,
        remainingNeed,
        priorityScore: score,
        priorityBreakdown: breakdown,
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore);

  return {
    byResource,
    rankedNeeds,
    totals: {
      verifiedActiveCount: verifiedActiveNeeds.length,
      pendingVerificationCount: allActiveNeeds.filter((n) => n.verificationStatus === 'Pending')
        .length,
      totalRemainingDemand: byResource.reduce((s, r) => s + r.totalRequested, 0),
      totalAvailableStock: byResource.reduce((s, r) => s + r.availableQuantity, 0),
      totalShortage: byResource.reduce((s, r) => s + r.shortageQuantity, 0),
    },
  };
}

/**
 * B. Explainable Rule-Based Demand Forecasting Engine.
 * Uses weighted moving average of historical weekly demand + winter escalation factor.
 * Explicitly documented as a rule-based algorithm, NOT a trained ML model.
 */
export function generateDemandForecast(state) {
  const { historicalDemand = [], inventory = [], needs = [] } = state;

  const forecasts = RESOURCE_TYPES.map((resourceType) => {
    const series = historicalDemand.map((w) => w[resourceType] || 0);
    const n = series.length;

    // Weighted moving average giving higher weight to recent weeks
    let weightedSum = 0;
    let weightTotal = 0;
    series.forEach((val, idx) => {
      const w = idx + 1;
      weightedSum += val * w;
      weightTotal += w;
    });
    const wma = weightTotal > 0 ? weightedSum / weightTotal : 0;

    // Compute recent week-over-week growth rate (clamped between -10% and +35%)
    const prev = n >= 2 ? series[n - 2] : wma;
    const latest = n >= 1 ? series[n - 1] : wma;
    const rawGrowth = prev > 0 ? (latest - prev) / prev : 0.1;
    const growthRate = Math.max(-0.1, Math.min(0.35, rawGrowth));

    // Predicted demand for next 7 days
    const predictedDemand = Math.round(wma * (1 + growthRate));
    const availableStock = inventory
      .filter((i) => i.resourceType === resourceType)
      .reduce((s, i) => s + i.quantity, 0);

    const expectedShortage = Math.max(0, predictedDemand - availableStock);
    const trendDirection =
      growthRate > 0.08 ? 'Surging' : growthRate > 0 ? 'Rising' : 'Stable';

    const explanation = `Rule-based weighted moving average (${Math.round(
      wma
    )} units/wk) adjusted by ${Math.round(
      growthRate * 100
    )}% recent weekly trend. Current stock (${availableStock}) vs. projected ${predictedDemand} yields ${
      expectedShortage > 0
        ? `an expected shortfall of ${expectedShortage} units.`
        : 'adequate coverage for the next 7 days.'
    }`;

    return {
      resourceType,
      historicalLatest: latest,
      weightedBaseline: Math.round(wma),
      growthRatePercent: Math.round(growthRate * 100),
      predictedDemand,
      availableStock,
      expectedShortage,
      trendDirection,
      explanation,
    };
  });

  // Regional demand trends from active requests
  const regionMap = new Map();
  for (const need of needs) {
    if (need.status === 'Rejected') continue;
    const region = need.region || 'Other';
    const current = regionMap.get(region) || {
      region,
      totalRequested: 0,
      fulfilled: 0,
      criticalCount: 0,
      requestsCount: 0,
    };
    current.totalRequested += need.requiredQuantity;
    current.fulfilled += need.fulfilledQuantity || 0;
    current.requestsCount += 1;
    if (need.urgency === 'Critical') current.criticalCount += 1;
    regionMap.set(region, current);
  }

  const regionalTrends = Array.from(regionMap.values())
    .map((r) => ({
      ...r,
      unmetDemand: Math.max(0, r.totalRequested - r.fulfilled),
      projectedNextWeek: Math.round(Math.max(0, r.totalRequested - r.fulfilled) * 1.15),
    }))
    .sort((a, b) => b.unmetDemand - a.unmetDemand);

  return {
    methodology:
      'Rule-based weighted moving average with bounded weekly growth factor (deterministic statistical heuristic, not a trained ML model).',
    generatedAt: new Date().toISOString(),
    forecasts,
    regionalTrends,
    historicalSeries: historicalDemand,
  };
}

/**
 * C. Smart Resource Allocation Engine.
 * 1. Retrieves verified requests with remaining demand.
 * 2. Checks available stock per resource type.
 * 3. Ranks by transparent priority score.
 * 4. Recommends quantities ensuring total allocation never exceeds available stock.
 * 5. Explains every recommendation.
 */
export function generateSmartAllocations(state, referenceDate = new Date()) {
  const analysis = analyzeDemand(state, referenceDate);
  const remainingStockByResource = {};
  for (const row of analysis.byResource) {
    remainingStockByResource[row.resourceType] = row.availableQuantity;
  }

  const recommendations = [];

  for (const need of analysis.rankedNeeds) {
    if (need.remainingNeed <= 0) continue;
    const stockLeft = remainingStockByResource[need.resourceType] || 0;
    if (stockLeft <= 0) {
      recommendations.push({
        id: `ALLOC-${need.id}-${Date.now().toString().slice(-4)}`,
        needId: need.id,
        location: need.location,
        region: need.region,
        resourceType: need.resourceType,
        urgency: need.urgency,
        requestedQuantity: need.remainingNeed,
        recommendedQuantity: 0,
        priorityScore: need.priorityScore,
        status: 'Pending',
        explanation: `Priority #${recommendations.length + 1} (score ${need.priorityScore}/100, ${need.urgency} urgency). Zero ${need.resourceType} remaining in inventory; immediate procurement or donation intake required.`,
        createdAt: new Date().toISOString(),
      });
      continue;
    }

    const allocatedQty = Math.min(need.remainingNeed, stockLeft);
    remainingStockByResource[need.resourceType] -= allocatedQty;
    const coveragePct = Math.round((allocatedQty / need.remainingNeed) * 100);

    recommendations.push({
      id: `ALLOC-${need.id}-${Math.floor(1000 + Math.random() * 9000)}`,
      needId: need.id,
      location: need.location,
      region: need.region,
      resourceType: need.resourceType,
      urgency: need.urgency,
      requestedQuantity: need.remainingNeed,
      recommendedQuantity: allocatedQty,
      priorityScore: need.priorityScore,
      status: 'Pending',
      explanation: `Ranked with priority score ${need.priorityScore}/100 (${need.urgency} urgency, ${need.beneficiaries} beneficiaries). Recommending ${allocatedQty} of ${need.remainingNeed} units (${coveragePct}% coverage) while keeping remaining ${need.resourceType} stock at ${remainingStockByResource[need.resourceType]} units.`,
      createdAt: new Date().toISOString(),
    });
  }

  return recommendations;
}

/**
 * D. Actionable AI Insights derived strictly from live application state.
 */
export function generateAIInsights(state, referenceDate = new Date()) {
  const analysis = analyzeDemand(state, referenceDate);
  const forecast = generateDemandForecast(state);
  const insights = [];

  // 1. Highest verified resource shortage
  const topShortageResource = [...analysis.byResource].sort(
    (a, b) => b.shortageQuantity - a.shortageQuantity
  )[0];

  const topNeed = analysis.rankedNeeds[0];
  if (topNeed) {
    insights.push({
      id: 'INS-TOP-NEED',
      severity: topNeed.urgency === 'Critical' ? 'critical' : 'warning',
      title: `Highest Priority Verified Location: ${topNeed.location}`,
      detail: `${topNeed.location} (${topNeed.region}) requires ${topNeed.remainingNeed} ${topNeed.resourceType} with a priority score of ${topNeed.priorityScore}/100 affecting ${topNeed.beneficiaries} beneficiaries.`,
    });
  }

  if (topShortageResource && topShortageResource.shortageQuantity > 0) {
    insights.push({
      id: 'INS-TOP-SHORTAGE',
      severity: 'critical',
      title: `Critical Resource Deficit: ${topShortageResource.resourceType}`,
      detail: `Verified demand is ${topShortageResource.totalRequested} units against ${topShortageResource.availableQuantity} in stock — a shortage of ${topShortageResource.shortageQuantity} units.`,
    });
  }

  // 2. Low-stock items below threshold
  const lowStockItems = (state.inventory || []).filter((i) => i.quantity < i.minThreshold);
  if (lowStockItems.length > 0) {
    insights.push({
      id: 'INS-LOW-STOCK',
      severity: 'warning',
      title: `${lowStockItems.length} Inventory Item(s) Below Safety Threshold`,
      detail: `Replenishment needed for: ${lowStockItems
        .map((i) => `${i.itemName} (${i.quantity}/${i.minThreshold})`)
        .join(', ')}.`,
    });
  }

  // 3. Pending verification backlog
  if (analysis.totals.pendingVerificationCount > 0) {
    insights.push({
      id: 'INS-PENDING-VERIFY',
      severity: 'info',
      title: `${analysis.totals.pendingVerificationCount} Request(s) Awaiting Verification`,
      detail:
        'Unverified requests are excluded from Smart Allocation until an Administrator verifies field need.',
    });
  }

  // 4. Forecast replenishment alert
  const surgingForecast = forecast.forecasts.find((f) => f.expectedShortage > 0);
  if (surgingForecast) {
    insights.push({
      id: 'INS-FORECAST',
      severity: 'warning',
      title: `7-Day Forecast Alert: ${surgingForecast.resourceType}`,
      detail: `Projected demand of ${surgingForecast.predictedDemand} units exceeds current stock by ${surgingForecast.expectedShortage} units.`,
    });
  }

  return insights;
}
