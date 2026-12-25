import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBusinessPresumptiveTax } from '../engines/businessTaxEngine.js';
import { toPaise } from '../engines/moneyUtils.js';

test('6% digital + 8% cash presumptive profit calculation under Sec 58 / 44AD', () => {
  const res = calculateBusinessPresumptiveTax({
    taxYear: '2026-27',
    digitalTurnover: 10000000, // ₹1 Crore -> 6% = ₹6,00,000
    cashTurnover: 2000000, // ₹20 Lakh -> 8% = ₹1,60,000
  });

  assert.equal(res.eligibility.isEligible, true);
  assert.equal(res.turnoverBreakdown.digitalPresumptivePaise, toPaise(600000));
  assert.equal(res.turnoverBreakdown.cashPresumptivePaise, toPaise(160000));
  assert.equal(res.turnoverBreakdown.effectiveBusinessProfitPaise, toPaise(760000));
});

test('Enhanced ₹3 Crore limit applies when cash receipts <= 5%', () => {
  const eligible = calculateBusinessPresumptiveTax({
    taxYear: '2026-27',
    digitalTurnover: 27000000, // ₹2.70 Cr
    cashTurnover: 1000000, // ₹10 L (3.57% cash)
  });
  assert.equal(eligible.eligibility.isEligible, true);
  assert.equal(eligible.eligibility.applicableTurnoverLimitPaise, toPaise(30000000));

  const disqualified = calculateBusinessPresumptiveTax({
    taxYear: '2026-27',
    digitalTurnover: 25000000, // ₹2.50 Cr
    cashTurnover: 3000000, // ₹30 L (10.71% cash > 5%)
  });
  assert.equal(disqualified.eligibility.isEligible, false);
});