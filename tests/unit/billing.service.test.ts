import { describe, it, expect } from 'vitest';
import { billingService } from '../../src/modules/billing/billing.service';
import { createTestOrgWithOwner } from '../helpers';
import { db } from '../../src/database/store';

describe('BillingService', () => {
  describe('getBillingInfo', () => {
    it('should return billing info with zero usage', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'b1@t.com' });
      const info = billingService.getBillingInfo(org.id);
      expect(info.quota).toBe(1000);
      expect(info.usedCalls).toBe(0);
      expect(info.remainingCalls).toBe(1000);
      expect(info.totalCost).toBe(0);
    });

    it('should calculate cost for usage within first tier', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'b2@t.com' });
      const billing = db.findBillingByOrg(org.id)!;
      billing.usedCalls = 50;
      const info = billingService.getBillingInfo(org.id);
      expect(info.totalCost).toBe(5.0); // 50 * $0.10
    });

    it('should throw for non-existent org billing', () => {
      expect(() => billingService.getBillingInfo('fake-id')).toThrow('Billing record not found');
    });
  });

  describe('calculateCost', () => {
    it('should calculate zero cost for zero calls', () => {
      const { totalCost } = billingService.calculateCost(0);
      expect(totalCost).toBe(0);
    });

    it('should calculate cost for 50 calls (tier 1 only)', () => {
      const { totalCost, breakdown } = billingService.calculateCost(50);
      expect(totalCost).toBe(5.0);
      expect(breakdown).toHaveLength(1);
    });

    it('should calculate cost across multiple tiers for 500 calls', () => {
      const { totalCost, breakdown } = billingService.calculateCost(500);
      expect(totalCost).toBe(41.97);
      expect(breakdown).toHaveLength(3);
    });

    it('should calculate cost for large usage', () => {
      const { totalCost } = billingService.calculateCost(1000);
      expect(totalCost).toBeGreaterThan(0);
      expect(typeof totalCost).toBe('number');
    });
  });

  describe('updateQuota', () => {
    it('should update quota', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'bq@t.com' });
      const updated = billingService.updateQuota(org.id, 5000);
      expect(updated.quota).toBe(5000);
    });

    it('should reject negative quota', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'bnq@t.com' });
      expect(() => billingService.updateQuota(org.id, -1)).toThrow('Quota cannot be negative');
    });

    it('should allow zero quota', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'bzq@t.com' });
      const updated = billingService.updateQuota(org.id, 0);
      expect(updated.quota).toBe(0);
    });
  });

  describe('getUsageHistory', () => {
    it('should return empty usage for new org', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'bu@t.com' });
      const usage = billingService.getUsageHistory(org.id);
      expect(usage.entries).toHaveLength(0);
      expect(usage.total).toBe(0);
    });
  });
});
