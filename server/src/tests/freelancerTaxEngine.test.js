import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFreelancerTax } from '../engines/freelancerTaxEngine.js';
import { toPaise } from '../engines/moneyUtils.js';

test('Eligible IT freelancer with ₹24,00,000 digital receipts gets 50% presumptive profit and ₹0 New Regime tax', () => {
  const result = calculateFreelancerTax({
    professionCode: 'it_software',
    residentialStatus: 'resident',
    digitalReceipts: 2400000,
    cashReceipts: 0,
  });

  // 50% of ₹24L = ₹12L presumptive income -> full Section 156 rebate under New Regime = ₹0 tax
  assert.equal(result.eligibility.isEligible, true);
  assert.equal(result.receiptsBreakdown.minimumPresumptiveProfitPaise, toPaise(1200000));
  assert.equal(result.receiptsBreakdown.effectiveBusinessIncomePaise, toPaise(1200000));
  assert.equal(result.taxComputation.newRegime.totalTaxPayablePaise, 0);
});

test('₹65,00,000 gross receipts with <= 5% cash qualifies for enhanced ₹75L limit', () => {
  const result = calculateFreelancerTax({
    professionCode: 'technical_consultancy',
    residentialStatus: 'resident',
    digitalReceipts: 6300000,
    cashReceipts: 200000, // 3.08% cash <= 5%
  });

  assert.equal(result.eligibility.isEligible, true);
  assert.equal(result.eligibility.applicableTurnoverLimitPaise, toPaise(7500000));
  assert.equal(result.receiptsBreakdown.minimumPresumptiveProfitPaise, toPaise(3250000));
});

test('₹60,00,000 gross receipts with > 5% cash fails ₹50L cap and switches to regular books', () => {
  const result = calculateFreelancerTax({
    professionCode: 'design_ux',
    residentialStatus: 'resident',
    digitalReceipts: 5400000,
    cashReceipts: 600000, // 10% cash > 5% -> limit drops to ₹50L -> ineligible
    actualExpenses: 2200000,
  });

  assert.equal(result.eligibility.isEligible, false);
  assert.equal(result.eligibility.applicableTurnoverLimitPaise, toPaise(5000000));
  assert.equal(result.receiptsBreakdown.methodApplied, 'regular_books_mandatory');
  assert.equal(result.receiptsBreakdown.effectiveBusinessIncomePaise, toPaise(3800000));
});

test('Non-resident freelancer is disqualified from presumptive taxation', () => {
  const result = calculateFreelancerTax({
    professionCode: 'it_software',
    residentialStatus: 'non_resident',
    digitalReceipts: 1500000,
    cashReceipts: 0,
    actualExpenses: 300000,
  });

  assert.equal(result.eligibility.isEligible, false);
  assert.equal(result.receiptsBreakdown.effectiveBusinessIncomePaise, toPaise(1200000));
});