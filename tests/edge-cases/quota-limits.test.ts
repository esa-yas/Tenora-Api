import { describe, it, expect } from 'vitest';
import { billingService } from '../../src/modules/billing/billing.service';
import { createTestOrgWithOwner } from '../helpers';
import { db } from '../../src/database/store';

describe('Quota Limits Edge Cases', () => {
  describe('Quota exhaustion', () => {
    it('should track quota usage correctly', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'ql1@t.com' });
      const billing = db.findBillingByOrg(org.id)!;
      billing.usedCalls = 999;
      const info = billingService.getBillingInfo(org.id);
      expect(info.remainingCalls).toBe(1);
    });

    it('should show zero remaining when quota exhausted', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'ql2@t.com' });
      const billing = db.findBillingByOrg(org.id)!;
      billing.usedCalls = 1000;
      const info = billingService.getBillingInfo(org.id);
      expect(info.remainingCalls).toBe(0);
    });

    it('should handle over-usage gracefully', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'ql3@t.com' });
      const billing = db.findBillingByOrg(org.id)!;
      billing.usedCalls = 1500;
      const info = billingService.getBillingInfo(org.id);
      expect(info.remainingCalls).toBe(0); // Max(0, ...) clamp
    });
  });

  describe('Quota update edge cases', () => {
    it('should allow setting quota to zero', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'ql4@t.com' });
      const result = billingService.updateQuota(org.id, 0);
      expect(result.quota).toBe(0);
    });

    it('should allow setting very large quota', async () => {
      const { org } = await createTestOrgWithOwner({ userEmail: 'ql5@t.com' });
      const result = billingService.updateQuota(org.id, 1_000_000);
      expect(result.quota).toBe(1_000_000);
    });
  });

  describe('Billing tier edge cases', () => {
    it('should handle exactly 1 call', () => {
      const { totalCost } = billingService.calculateCost(1);
      expect(totalCost).toBe(0.10);
    });

    it('should handle exact tier boundary (100 calls)', () => {
      const { totalCost } = billingService.calculateCost(100);
      expect(totalCost).toBe(10.0);
    });
  });
});
