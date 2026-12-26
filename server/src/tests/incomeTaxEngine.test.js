import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateIncomeTax } from '../engines/incomeTaxEngine.js';
import { toPaise } from '../engines/moneyUtils.js';

test('Zero income yields zero tax in both regimes', () => {
  const result = calculateIncomeTax({
    salaryIncome: 0,
    otherIncome: 0,
    employmentCategory: 'salaried',
  });

  assert.equal(result.grossTotalIncomePaise, 0);
  assert.equal(result.newRegime.totalTaxPayablePaise, 0);
  assert.equal(result.oldRegime.totalTaxPayablePaise, 0);
  assert.equal(result.comparison.savingsPaise, 0);
});

test('Salaried ₹12,75,000 gross income gets full Section 156 rebate under New Regime', () => {
  const result = calculateIncomeTax({
    salaryIncome: 1275000,
    employmentCategory: 'salaried',
    residentialStatus: 'resident',
  });

  // ₹12,75,000 - ₹75,000 standard deduction = ₹12,00,000 taxable -> ₹60,000 slab tax - ₹60,000 rebate = ₹0
  assert.equal(result.newRegime.taxableIncomePaise, toPaise(1200000));
  assert.equal(result.newRegime.rebatePaise, toPaise(60000));
  assert.equal(result.newRegime.totalTaxPayablePaise, 0);
  assert.equal(result.comparison.recommendedRegime, 'new');
});

test('Marginal relief caps tax just above ₹12,00,000 taxable income in New Regime', () => {
  // Gross ₹12,85,000 -> Taxable ₹12,10,000 (₹10,000 excess over ₹12L)
  // Slab tax on ₹12.10L = ₹60,000 + 15% of ₹10,000 (₹1,500) = ₹61,500
  // With marginal relief, tax before cess cannot exceed ₹10,000 -> + 4% cess = ₹10,400
  const result = calculateIncomeTax({
    salaryIncome: 1285000,
    employmentCategory: 'salaried',
    residentialStatus: 'resident',
  });

  assert.equal(result.newRegime.taxableIncomePaise, toPaise(1210000));
  assert.equal(result.newRegime.totalTaxPayablePaise, toPaise(10400));
});

test('Old Regime caps 80C at ₹1.5L and 80D at ₹25k for general resident', () => {
  const result = calculateIncomeTax({
    salaryIncome: 1000000,
    basicSalary: 500000,
    hraReceived: 200000,
    rentPaid: 180000,
    isMetro: true,
    section80C: 250000, // exceeds 1.5L cap
    section80D: 40000,  // exceeds 25k cap
    employmentCategory: 'salaried',
    ageGroup: 'general',
  });

  assert.equal(result.oldRegime.eligible80CPaise, toPaise(150000));
  assert.equal(result.oldRegime.eligible80DPaise, toPaise(25000));
  // HRA exemption: min(2,00,000, 1,80,000 - 50,000 = 1,30,000, 50% of 5,00,000 = 2,50,000) = 1,30,000
  assert.equal(result.oldRegime.hraExemptionPaise, toPaise(130000));
});

test('Surcharge marginal relief triggers cleanly at ₹50,10,000 taxable income', () => {
  const result = calculateIncomeTax({
    salaryIncome: 5085000, // - 75k std ded = 50,10,000 taxable
    employmentCategory: 'salaried',
    residentialStatus: 'resident',
  });

  assert.equal(result.newRegime.taxableIncomePaise, toPaise(5010000));
  assert.ok(result.newRegime.marginalReliefPaise > 0);
});

test('Standard deduction is capped at actual salary income (Sec 16(ia) / Sec 19)', () => {
  const result = calculateIncomeTax({
    salaryIncome: 20000,
    businessIncome: 1200000,
    employmentCategory: 'salaried',
    residentialStatus: 'resident',
  });

  assert.equal(result.newRegime.standardDeductionPaise, toPaise(20000));
  assert.equal(result.oldRegime.standardDeductionPaise, toPaise(20000));
  assert.equal(result.newRegime.taxableIncomePaise, toPaise(1200000));
});

test('Surcharge marginal relief also triggers above ₹50L when special-rate capital gains exist', () => {
  const result = calculateIncomeTax({
    salaryIncome: 5060000, // - 75k std ded = 49,85,000 normal
    stcg111A: 25000,       // total taxable = 50,10,000
    employmentCategory: 'salaried',
    residentialStatus: 'resident',
  });

  assert.equal(result.newRegime.taxableIncomePaise, toPaise(5010000));
  assert.ok(result.newRegime.surchargeMarginalReliefPaise > 0);
});