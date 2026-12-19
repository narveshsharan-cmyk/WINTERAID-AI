import {
  analyzeDemand,
  generateAIInsights,
  generateDemandForecast,
  generateSmartAllocations,
} from '../algorithms/aiEngine.js';

/**
 * Grounded AI Relief Assistant.
 * - Uses ONLY actual backend application data.
 * - Never invents figures.
 * - Never executes resource allocations independently (read-only advisory).
 * - Optionally calls Amazon Bedrock if BEDROCK_ENABLED=true and configured.
 */
export async function answerReliefQuestion(question, state) {
  const q = String(question || '').trim();
  if (!q) {
    return {
      answer: 'Please enter a question about inventory, relief requests, deliveries, or allocations.',
      source: 'system',
      groundedData: {},
    };
  }

  const analysis = analyzeDemand(state);
  const forecast = generateDemandForecast(state);
  const insights = generateAIInsights(state);
  const allocations = state.allocations?.length
    ? state.allocations
    : generateSmartAllocations(state);

  const facts = {
    totalRequests: state.needs.length,
    verifiedOpenRequests: analysis.totals.verifiedActiveCount,
    pendingVerification: analysis.totals.pendingVerificationCount,
    inventoryByResource: analysis.byResource,
    topRankedNeed: analysis.rankedNeeds[0] || null,
    pendingDeliveries: state.deliveries.filter((d) =>
      ['Pending', 'Assigned', 'In Transit'].includes(d.status)
    ),
    lowStockItems: state.inventory.filter((i) => i.quantity < i.minThreshold),
    latestAllocations: allocations.slice(0, 5),
    forecasts: forecast.forecasts,
    insights,
  };

  // Optional Amazon Bedrock integration when explicitly enabled
  if (process.env.BEDROCK_ENABLED === 'true') {
    try {
      const { BedrockRuntimeClient, InvokeModelCommand } = await import(
        '@aws-sdk/client-bedrock-runtime'
      );
      const client = new BedrockRuntimeClient({
        region: process.env.AWS_REGION || 'us-east-1',
      });
      const prompt = `You are WINTERAID AI Relief Assistant. Answer ONLY using the JSON facts below. Never invent numbers, and never claim to execute allocations yourself.\n\nFACTS:\n${JSON.stringify(
        facts
      )}\n\nUSER QUESTION: ${q}`;

      const command = new InvokeModelCommand({
        modelId: process.env.BEDROCK_MODEL_ID || 'anthropic.claude-3-haiku-20240307-v1:0',
        contentType: 'application/json',
        accept: 'application/json',
        body: JSON.stringify({
          anthropic_version: 'bedrock-2023-05-31',
          max_tokens: 450,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      const res = await client.send(command);
      const parsed = JSON.parse(new TextDecoder().decode(res.body));
      const text = parsed?.content?.[0]?.text;
      if (text) {
        return {
          answer: text,
          source: 'amazon-bedrock',
          groundedData: facts,
        };
      }
    } catch {
      // Fall back gracefully to deterministic grounded engine if Bedrock is unavailable
    }
  }

  // Deterministic, 100% data-grounded response engine
  const lower = q.toLowerCase();

  if (lower.includes('highest') || lower.includes('shortage') || lower.includes('urgent')) {
    const topNeed = facts.topRankedNeed;
    const topShortage = [...facts.inventoryByResource].sort(
      (a, b) => b.shortageQuantity - a.shortageQuantity
    )[0];
    return {
      answer:
        `Based on current verified data:\n` +
        `• **Highest-priority verified location**: ${
          topNeed
            ? `${topNeed.location} (${topNeed.region}) — needs ${topNeed.remainingNeed} ${topNeed.resourceType} (Priority Score: ${topNeed.priorityScore}/100, Urgency: ${topNeed.urgency}).`
            : 'No open verified requests.'
        }\n` +
        `• **Largest category shortage**: ${
          topShortage && topShortage.shortageQuantity > 0
            ? `${topShortage.resourceType} has a net shortage of ${topShortage.shortageQuantity} units (${topShortage.totalRequested} requested vs. ${topShortage.availableQuantity} available).`
            : 'All resource categories currently have sufficient stock.'
        }`,
      source: 'deterministic-grounded-engine',
      groundedData: { topNeed, topShortage },
    };
  }

  if (lower.includes('blanket') || lower.includes('available') || lower.includes('stock') || lower.includes('inventory')) {
    const blankets = facts.inventoryByResource.find((r) => r.resourceType === 'Blankets');
    const summaryLines = facts.inventoryByResource
      .map(
        (r) =>
          `• **${r.resourceType}**: ${r.availableQuantity} available | ${r.totalRequested} verified demand | Shortage: ${r.shortageQuantity}`
      )
      .join('\n');
    return {
      answer:
        `Current inventory availability across all categories (read-only):\n` +
        `• **Blankets**: ${blankets?.availableQuantity ?? 0} units available across depots.\n\n` +
        summaryLines,
      source: 'deterministic-grounded-engine',
      groundedData: { inventoryByResource: facts.inventoryByResource },
    };
  }

  if (lower.includes('allocation') || lower.includes('recommend')) {
    if (facts.latestAllocations.length === 0) {
      return {
        answer:
          'There are currently no allocation recommendations generated. Run Smart Allocation in the AI Intelligence tab; an Administrator must review and approve any recommendation before stock is committed.',
        source: 'deterministic-grounded-engine',
        groundedData: {},
      };
    }
    const lines = facts.latestAllocations
      .map(
        (a) =>
          `• **${a.location}** (${a.resourceType}): Recommend ${a.recommendedQuantity}/${a.requestedQuantity} units — Priority ${a.priorityScore}/100 (${a.status}).`
      )
      .join('\n');
    return {
      answer:
        `Top Smart Allocation recommendations (advisory — requires Administrator approval to execute):\n` +
        lines,
      source: 'deterministic-grounded-engine',
      groundedData: { allocations: facts.latestAllocations },
    };
  }

  if (lower.includes('deliver') || lower.includes('transit') || lower.includes('pending')) {
    const pending = facts.pendingDeliveries;
    const lines = pending
      .slice(0, 5)
      .map(
        (d) =>
          `• **${d.id}** → ${d.destination}: ${d.quantity} ${d.resourceType} (${d.status}, Volunteer: ${d.volunteerName})`
      )
      .join('\n');
    return {
      answer:
        `There are **${pending.length}** active/pending deliveries:\n` +
        (lines || '• No pending deliveries.'),
      source: 'deterministic-grounded-engine',
      groundedData: { pendingDeliveries: pending },
    };
  }

  if (lower.includes('replenish') || lower.includes('low') || lower.includes('forecast')) {
    const low = facts.lowStockItems
      .map((i) => `• **${i.itemName}** (${i.warehouseLocation}): ${i.quantity}/${i.minThreshold} ${i.unit}`)
      .join('\n');
    const forecastShort = facts.forecasts
      .filter((f) => f.expectedShortage > 0)
      .map((f) => `• **${f.resourceType}**: Predicted ${f.predictedDemand}, Expected shortage ${f.expectedShortage}`)
      .join('\n');
    return {
      answer:
        `Replenishment & 7-Day Forecast Summary:\n` +
        (low ? `**Low-stock items below threshold:**\n${low}\n\n` : '') +
        (forecastShort ? `**Projected 7-day shortages (rule-based):**\n${forecastShort}` : 'No projected 7-day shortages.'),
      source: 'deterministic-grounded-engine',
      groundedData: { lowStockItems: facts.lowStockItems, forecasts: facts.forecasts },
    };
  }

  // Default executive summary
  return {
    answer:
      `WINTERAID AI Live Data Summary:\n` +
      `• **Relief Requests**: ${facts.totalRequests} total (${facts.verifiedOpenRequests} verified open, ${facts.pendingVerification} pending verification)\n` +
      `• **Total Verified Shortage**: ${analysis.totals.totalShortage} units across all categories\n` +
      `• **Active Deliveries**: ${facts.pendingDeliveries.length} pending/in-transit\n` +
      `• **Low-Stock Alerts**: ${facts.lowStockItems.length} item(s) below safety threshold\n\n` +
      `Ask me about shortages, blanket stock, allocation recommendations, pending deliveries, or replenishment needs.`,
    source: 'deterministic-grounded-engine',
    groundedData: analysis.totals,
  };
}
