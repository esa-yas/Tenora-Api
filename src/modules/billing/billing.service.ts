import { db } from '../../database/store';
import { NotFoundError, ForbiddenError } from '../../utils/errors';
import { config } from '../../config';
import { BillingRecord, UsageEntry } from '../../database/types';

export interface BillingInfo {
  orgId: string;
  quota: number;
  usedCalls: number;
  remainingCalls: number;
  totalCost: number;
  costBreakdown: Array<{
    tier: string;
    calls: number;
    ratePerCall: number;
    subtotal: number;
  }>;
}

export interface UsageInfo {
  entries: UsageEntry[];
  total: number;
}

/**
 * Billing service.
 * Manages organization quotas, usage tracking, and cost calculation.
 */
export class BillingService {
  /**
   * Get billing info for an organization including cost breakdown.
   */
  getBillingInfo(orgId: string): BillingInfo {
    const billing = db.findBillingByOrg(orgId);
    if (!billing) {
      throw new NotFoundError('Billing record not found');
    }

    const { totalCost, breakdown } = this.calculateCost(billing.usedCalls);

    return {
      orgId,
      quota: billing.quota,
      usedCalls: billing.usedCalls,
      remainingCalls: Math.max(0, billing.quota - billing.usedCalls),
      totalCost,
      costBreakdown: breakdown,
    };
  }

  /**
   * Get usage history for an organization.
   */
  getUsageHistory(orgId: string): UsageInfo {
    const entries = db.getOrgUsage(orgId);
    return {
      entries: entries.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()),
      total: entries.length,
    };
  }

  /**
   * Update quota for an organization. Only owner can do this.
   */
  updateQuota(orgId: string, newQuota: number): BillingRecord {
    const billing = db.findBillingByOrg(orgId);
    if (!billing) {
      throw new NotFoundError('Billing record not found');
    }

    if (newQuota < 0) {
      throw new ForbiddenError('Quota cannot be negative');
    }

    billing.quota = newQuota;
    billing.updatedAt = new Date();
    return billing;
  }

  /**
   * Calculate the total cost based on tiered pricing.
   *
   * Tiers:
   *   0-100 calls:  $0.10/call
   *   101-500 calls: $0.08/call
   *   501+ calls:    $0.05/call
   */
  calculateCost(totalCalls: number): {
    totalCost: number;
    breakdown: Array<{
      tier: string;
      calls: number;
      ratePerCall: number;
      subtotal: number;
    }>;
  } {
    const breakdown: Array<{
      tier: string;
      calls: number;
      ratePerCall: number;
      subtotal: number;
    }> = [];

    let remainingCalls = totalCalls;
    let totalCost = 0;

    for (const tier of config.billing.tiers) {
      if (remainingCalls <= 0) break;

      const tierSize = tier.max === Infinity ? remainingCalls : tier.max - tier.min;
      const tierCalls = Math.min(remainingCalls, tierSize);
      const subtotal = tierCalls * tier.ratePerCall;

      breakdown.push({
        tier: `${tier.min}-${tier.max === Infinity ? '∞' : tier.max}`,
        calls: tierCalls,
        ratePerCall: tier.ratePerCall,
        subtotal: Math.round(subtotal * 100) / 100,
      });

      totalCost += subtotal;
      remainingCalls -= tierCalls;
    }

    return {
      totalCost: Math.round(totalCost * 100) / 100,
      breakdown,
    };
  }
}

export const billingService = new BillingService();
