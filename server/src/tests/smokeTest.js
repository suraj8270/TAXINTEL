import assert from 'node:assert/strict';
import { calculateIncomeTax } from '../engines/incomeTaxEngine.js';
import { calculateFreelancerTax } from '../engines/freelancerTaxEngine.js';
import { calculateGstLine, validateGstin } from '../engines/gstEngine.js';
import { calculateBusinessPresumptiveTax } from '../engines/businessTaxEngine.js';
import { calculateAdvanceTaxSchedule } from '../engines/advanceTaxEngine.js';
import { toPaise } from '../engines/moneyUtils.js';

const taxYears = ['2024-25', '2025-26', '2026-27'];

for (const taxYear of taxYears) {
  const incomeRes = calculateIncomeTax({
    taxYear,
    employmentCategory: 'salaried',
    residentialStatus: 'resident',
    ageGroup: 'general',
    salaryIncome: 1450000,
    section80C: 150000,
    section80D: 25000,
  });
  assert.ok(incomeRes.newRegime.totalTaxPayablePaise >= 0, `Invalid new regime tax for ${taxYear}`);
  assert.ok(incomeRes.oldRegime.totalTaxPayablePaise >= 0, `Invalid old regime tax for ${taxYear}`);
}

const freelancerRes = calculateFreelancerTax({
  taxYear: '2026-27',
  grossReceipts: 6000000,
  digitalReceiptShare: 100,
  actualExpenses: 1800000,
});
assert.equal(freelancerRes.eligibility.isEligible, true);
assert.equal(freelancerRes.presumptive.taxableIncomePaise, toPaise(3000000));

const gstRes = calculateGstLine({
  taxableValue: 100000,
  gstRate: 18,
  supplierStateCode: '29',
  placeOfSupplyStateCode: '27',
});
assert.equal(gstRes.supplyType, 'inter_state');
assert.equal(gstRes.totalGstPaise, toPaise(18000));

const invalidGstin = validateGstin('29ABCDE1234F1Z0', '29');
assert.equal(invalidGstin.valid, false);

const validGstin = validateGstin('29ABCDE1234F1ZW', '29');
assert.equal(validGstin.valid, true);

const bizRes = calculateBusinessPresumptiveTax({
  taxYear: '2026-27',
  digitalTurnover: 15000000,
  cashTurnover: 500000,
});
assert.equal(bizRes.eligibility.isEligible, true);
assert.equal(bizRes.turnoverBreakdown.digitalPresumptivePaise, toPaise(900000));

const advRes = calculateAdvanceTaxSchedule({
  taxYear: '2026-27',
  estimatedAnnualTaxPaise: toPaise(100000),
});
assert.equal(advRes.advanceTaxApplicable, true);
assert.equal(advRes.installments[0].cumulativeTargetPaise, toPaise(15000));

console.log('TaxIntel smoke checks passed across FY 2024-25, FY 2025-26, and TY 2026-27.');
