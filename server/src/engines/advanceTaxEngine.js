import { toPaise } from './moneyUtils.js';

/**
 * Floors shortfall amount to nearest multiple of ₹100 (10,000 paise) per Rule 119A of IT Rules.
 */
function floorToHundredRupeesPaise(paise) {
  if (paise <= 0) return 0;
  return Math.floor(paise / 10000) * 10000;
}

export function calculateAdvanceTaxSchedule(input = {}) {
  const taxYear = input.taxYear || '2026-27';
  const isPresumptive = Boolean(input.isPresumptive);
  const isSeniorCitizen = Boolean(input.isSeniorCitizen);
  const hasBusinessOrProfessionIncome =
    input.hasBusinessOrProfessionIncome === undefined
      ? true
      : Boolean(input.hasBusinessOrProfessionIncome);

  // Under Section 207(2), a resident senior citizen (60+) without business/profession income is exempt
  const isExemptSenior = isSeniorCitizen && !hasBusinessOrProfessionIncome;

  const estimatedAnnualTaxPaise =
    typeof input.estimatedAnnualTaxPaise === 'number'
      ? Math.max(0, Math.round(input.estimatedAnnualTaxPaise))
      : toPaise(input.estimatedAnnualTax ?? 0);

  const tdsTcsAlreadyPaidPaise =
    typeof input.tdsAndTcsPaidPaise === 'number'
      ? Math.max(0, Math.round(input.tdsAndTcsPaidPaise))
      : typeof input.tdsTcsAlreadyPaidPaise === 'number'
      ? Math.max(0, Math.round(input.tdsTcsAlreadyPaidPaise))
      : toPaise(input.tdsTcsAlreadyPaid ?? input.tdsAndTcsPaid ?? 0);

  const netAdvanceTaxPayablePaise = Math.max(
    0,
    estimatedAnnualTaxPaise - tdsTcsAlreadyPaidPaise
  );

  const q1PaidPaise =
    typeof input.q1PaidPaise === 'number'
      ? Math.max(0, Math.round(input.q1PaidPaise))
      : toPaise(input.q1Paid ?? 0);
  const q2PaidPaise =
    typeof input.q2PaidPaise === 'number'
      ? Math.max(0, Math.round(input.q2PaidPaise))
      : toPaise(input.q2Paid ?? 0);
  const q3PaidPaise =
    typeof input.q3PaidPaise === 'number'
      ? Math.max(0, Math.round(input.q3PaidPaise))
      : toPaise(input.q3Paid ?? 0);
  const q4PaidPaise =
    typeof input.q4PaidPaise === 'number'
      ? Math.max(0, Math.round(input.q4PaidPaise))
      : toPaise(input.q4Paid ?? 0);

  const totalPaidPaise = q1PaidPaise + q2PaidPaise + q3PaidPaise + q4PaidPaise;
  const balancePayablePaise = Math.max(0, netAdvanceTaxPayablePaise - totalPaidPaise);

  const q1Cum = Math.round(netAdvanceTaxPayablePaise * 0.15);
  const q2Cum = Math.round(netAdvanceTaxPayablePaise * 0.45);
  const q3Cum = Math.round(netAdvanceTaxPayablePaise * 0.75);
  const q4Cum = netAdvanceTaxPayablePaise;

  const installments = isPresumptive
    ? [
        {
          quarter: 'Q4 (100% Presumptive)',
          dueDate: 'Mar 15',
          cumulativePct: 100,
          cumulativeDuePaise: netAdvanceTaxPayablePaise,
          cumulativeTargetPaise: netAdvanceTaxPayablePaise,
          amountDuePaise: netAdvanceTaxPayablePaise,
        },
      ]
    : [
        {
          quarter: 'Q1 (15%)',
          dueDate: 'Jun 15',
          cumulativePct: 15,
          cumulativeDuePaise: q1Cum,
          cumulativeTargetPaise: q1Cum,
          amountDuePaise: q1Cum,
        },
        {
          quarter: 'Q2 (45%)',
          dueDate: 'Sep 15',
          cumulativePct: 45,
          cumulativeDuePaise: q2Cum,
          cumulativeTargetPaise: q2Cum,
          amountDuePaise: Math.max(0, q2Cum - q1Cum),
        },
        {
          quarter: 'Q3 (75%)',
          dueDate: 'Dec 15',
          cumulativePct: 75,
          cumulativeDuePaise: q3Cum,
          cumulativeTargetPaise: q3Cum,
          amountDuePaise: Math.max(0, q3Cum - q2Cum),
        },
        {
          quarter: 'Q4 (100%)',
          dueDate: 'Mar 15',
          cumulativePct: 100,
          cumulativeDuePaise: q4Cum,
          cumulativeTargetPaise: q4Cum,
          amountDuePaise: Math.max(0, q4Cum - q3Cum),
        },
      ];

  // Advance tax threshold under Section 208 is ₹10,000 (1,000,000 paise)
  const advanceTaxApplicable = !isExemptSenior && netAdvanceTaxPayablePaise >= 1000000;

  let interest234BPaise = 0;
  let interest234CPaise = 0;
  const interest234CMonths = Math.max(1, Number(input.monthsDelayed234B ?? 3));

  if (advanceTaxApplicable) {
    // Section 234B: triggered if total advance tax paid by Mar 31 < 90% of assessed tax
    const ninetyPctPaise = Math.round(netAdvanceTaxPayablePaise * 0.9);
    if (totalPaidPaise < ninetyPctPaise) {
      const shortfall234B = floorToHundredRupeesPaise(
        Math.max(0, netAdvanceTaxPayablePaise - totalPaidPaise)
      );
      interest234BPaise = Math.round(shortfall234B * 0.01 * interest234CMonths);
    }

    // Section 234C: quarterly deferment interest with statutory safe harbors (12% Q1, 36% Q2)
    if (isPresumptive) {
      const s4 = floorToHundredRupeesPaise(Math.max(0, netAdvanceTaxPayablePaise - totalPaidPaise));
      interest234CPaise = Math.round(s4 * 0.01 * 1);
    } else {
      const cum1 = q1PaidPaise;
      const cum2 = q1PaidPaise + q2PaidPaise;
      const cum3 = q1PaidPaise + q2PaidPaise + q3PaidPaise;
      const cum4 = totalPaidPaise;

      const safeQ1 = Math.round(netAdvanceTaxPayablePaise * 0.12);
      const safeQ2 = Math.round(netAdvanceTaxPayablePaise * 0.36);

      const s1 = cum1 < safeQ1 ? floorToHundredRupeesPaise(q1Cum - cum1) : 0;
      const s2 = cum2 < safeQ2 ? floorToHundredRupeesPaise(q2Cum - cum2) : 0;
      const s3 = cum3 < q3Cum ? floorToHundredRupeesPaise(q3Cum - cum3) : 0;
      const s4 = cum4 < q4Cum ? floorToHundredRupeesPaise(q4Cum - cum4) : 0;

      interest234CPaise = Math.round(
        s1 * 0.01 * 3 + s2 * 0.01 * 3 + s3 * 0.01 * 3 + s4 * 0.01 * 1
      );
    }
  }

  return {
    taxYear,
    isPresumptive,
    isSeniorCitizen,
    isExemptSenior,
    advanceTaxApplicable,
    estimatedAnnualTaxPaise,
    tdsTcsAlreadyPaidPaise,
    netAdvanceTaxPayablePaise,
    netTaxLiabilityPaise: netAdvanceTaxPayablePaise,
    totalPaidPaise,
    shortfallPaise: balancePayablePaise,
    balancePayablePaise,
    interest234BPaise,
    interest234CPaise,
    totalEstimatedInterestPaise: interest234BPaise + interest234CPaise,
    installments,
  };
}

export default calculateAdvanceTaxSchedule;
