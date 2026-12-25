import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAdvanceTaxSchedule } from '../engines/advanceTaxEngine.js';
import { toPaise } from '../engines/moneyUtils.js';

test('Advance tax cumulative targets (15%, 45%, 75%, 100%) on ₹2,00,000 net tax', () => {
  const res = calculateAdvanceTaxSchedule({
    taxYear: '2026-27',
    estimatedAnnualTaxPaise: toPaise(220000),
    tdsAndTcsPaidPaise: toPaise(20000),
  });

  assert.equal(res.advanceTaxApplicable, true);
  assert.equal(res.netTaxLiabilityPaise, toPaise(200000));
  assert.equal(res.installments[0].cumulativeTargetPaise, toPaise(30000));
  assert.equal(res.installments[1].cumulativeTargetPaise, toPaise(90000));
  assert.equal(res.installments[2].cumulativeTargetPaise, toPaise(150000));
  assert.equal(res.installments[3].cumulativeTargetPaise, toPaise(200000));
});

test('Senior citizen without business income is exempt from advance tax installments', () => {
  const res = calculateAdvanceTaxSchedule({
    taxYear: '2026-27',
    estimatedAnnualTaxPaise: toPaise(150000),
    isSeniorCitizen: true,
    hasBusinessOrProfessionIncome: false,
  });

  assert.equal(res.isExemptSenior, true);
  assert.equal(res.advanceTaxApplicable, false);
  assert.equal(res.totalEstimatedInterestPaise, 0);
});