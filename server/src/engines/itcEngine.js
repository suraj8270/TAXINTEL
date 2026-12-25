import { toPaise } from './moneyUtils.js';

export const EXPENSE_CATEGORIES = [
  {
    code: 'general_business',
    label: 'General Business Inputs / Raw Materials / IT Services',
    blockedUnder17_5: false,
    reason: '',
  },
  {
    code: 'capital_goods',
    label: 'Plant, Machinery & Office Equipment (Capital Goods)',
    blockedUnder17_5: false,
    reason: '',
  },
  {
    code: 'motor_vehicle_personal',
    label: 'Motor Vehicle (Passenger Seating ≤ 13, Non-Transport Business)',
    blockedUnder17_5: true,
    reason:
      'Blocked under Section 17(5)(a) of CGST Act: Motor vehicles for transportation of persons with seating capacity ≤ 13 (unless used for further supply, passenger transport, or driving training).',
  },
  {
    code: 'food_catering',
    aliases: ['food_beverages_catering'],
    label: 'Food, Beverages, Outdoor Catering & Event Refreshments',
    blockedUnder17_5: true,
    reason:
      'Blocked under Section 17(5)(b)(i) of CGST Act: Food and beverages, outdoor catering, beauty treatment, health services, and cosmetic surgery.',
  },
  {
    code: 'club_fitness',
    aliases: ['club_health_fitness'],
    label: 'Club Membership, Health & Fitness Centre',
    blockedUnder17_5: true,
    reason:
      'Blocked under Section 17(5)(b)(ii) of CGST Act: Membership of a club, health and fitness centre.',
  },
  {
    code: 'employee_travel_ltc',
    aliases: ['personal_consumption'],
    label: 'Employee Leave Travel / Home Travel Concession / Personal Consumption',
    blockedUnder17_5: true,
    reason:
      'Blocked under Section 17(5)(b)(iii) & Sec 17(1) of CGST Act: Personal consumption or travel benefits extended to employees on vacation.',
  },
  {
    code: 'immovable_construction',
    aliases: ['works_contract_immovable'],
    label: 'Works Contract / Construction of Immovable Property (Own Account)',
    blockedUnder17_5: true,
    reason:
      'Blocked under Section 17(5)(c) & (d) of CGST Act: Works contract services or goods/services received for construction of an immovable property on own account.',
  },
  {
    code: 'lost_stolen_free_samples',
    label: 'Goods Lost, Stolen, Destroyed, Written Off or Free Samples',
    blockedUnder17_5: true,
    reason:
      'Blocked under Section 17(5)(h) of CGST Act: Goods lost, stolen, destroyed, written off or disposed of by way of gift or free samples.',
  },
];

/**
 * Determines ITC eligibility for a purchase invoice under Section 16 & Section 17(5) CGST Act.
 */
export function classifyPurchaseItcEligibility({
  supplierGstin,
  expenseCategory = 'general_business',
  isCompositionSupplier = false,
  isPersonalUse = false,
}) {
  if (isCompositionSupplier) {
    return {
      itcStatus: 'ineligible',
      reason:
        'Ineligible under Section 17(5)(e) CGST Act: Tax paid by a supplier under the Composition Levy scheme cannot be claimed as Input Tax Credit.',
    };
  }

  if (!supplierGstin || supplierGstin.trim().length !== 15) {
    return {
      itcStatus: 'ineligible',
      reason:
        'Ineligible under Section 16(2) CGST Act: Valid 15-character tax invoice with registered supplier GSTIN is mandatory to claim ITC.',
    };
  }

  if (isPersonalUse) {
    return {
      itcStatus: 'ineligible',
      reason:
        'Ineligible under Section 17(1) CGST Act: Goods or services used exclusively for non-business / personal purposes do not qualify for ITC.',
    };
  }

  const matchedCat = EXPENSE_CATEGORIES.find(
    (c) => c.code === expenseCategory || (Array.isArray(c.aliases) && c.aliases.includes(expenseCategory))
  );
  if (matchedCat && matchedCat.blockedUnder17_5) {
    return {
      itcStatus: 'blocked_17_5',
      reason: matchedCat.reason,
    };
  }

  return {
    itcStatus: 'eligible',
    reason: 'Eligible business input credit under Section 16(1) of the CGST Act.',
  };
}

/**
 * Statutory GST ITC Utilization Engine (Section 49 CGST Act & Rule 88A).
 * All inputs and outputs are in integer Paise.
 */
export function computeStatutoryItcOffset({
  outputIgstPaise = 0,
  outputCgstPaise = 0,
  outputSgstPaise = 0,
  availableIgstItcPaise = 0,
  availableCgstItcPaise = 0,
  availableSgstItcPaise = 0,
  blockedItcPaise = 0,
  ineligibleItcPaise = 0,
}) {
  let remOutIgst = Math.max(0, Math.round(outputIgstPaise));
  let remOutCgst = Math.max(0, Math.round(outputCgstPaise));
  let remOutSgst = Math.max(0, Math.round(outputSgstPaise));

  let remItcIgst = Math.max(0, Math.round(availableIgstItcPaise));
  let remItcCgst = Math.max(0, Math.round(availableCgstItcPaise));
  let remItcSgst = Math.max(0, Math.round(availableSgstItcPaise));

  const utilised = {
    igstAgainstIgst: 0,
    igstAgainstCgst: 0,
    igstAgainstSgst: 0,
    cgstAgainstCgst: 0,
    cgstAgainstIgst: 0,
    sgstAgainstSgst: 0,
    sgstAgainstIgst: 0,
  };

  // STEP 1: Mandatory full exhaustion of IGST ITC first (Rule 88A)
  // 1a. IGST ITC -> Output IGST
  const igstToIgst = Math.min(remItcIgst, remOutIgst);
  utilised.igstAgainstIgst = igstToIgst;
  remItcIgst -= igstToIgst;
  remOutIgst -= igstToIgst;

  // 1b. Remaining IGST ITC -> Output CGST and Output SGST (in any order; here CGST then SGST)
  if (remItcIgst > 0 && remOutCgst > 0) {
    const igstToCgst = Math.min(remItcIgst, remOutCgst);
    utilised.igstAgainstCgst = igstToCgst;
    remItcIgst -= igstToCgst;
    remOutCgst -= igstToCgst;
  }

  if (remItcIgst > 0 && remOutSgst > 0) {
    const igstToSgst = Math.min(remItcIgst, remOutSgst);
    utilised.igstAgainstSgst = igstToSgst;
    remItcIgst -= igstToSgst;
    remOutSgst -= igstToSgst;
  }

  // STEP 2: CGST ITC can ONLY be used after IGST ITC is completely exhausted
  // 2a. CGST ITC -> Output CGST
  if (remItcCgst > 0 && remOutCgst > 0) {
    const cgstToCgst = Math.min(remItcCgst, remOutCgst);
    utilised.cgstAgainstCgst = cgstToCgst;
    remItcCgst -= cgstToCgst;
    remOutCgst -= cgstToCgst;
  }

  // 2b. Excess CGST ITC -> Output IGST (NEVER against Output SGST)
  if (remItcCgst > 0 && remOutIgst > 0) {
    const cgstToIgst = Math.min(remItcCgst, remOutIgst);
    utilised.cgstAgainstIgst = cgstToIgst;
    remItcCgst -= cgstToIgst;
    remOutIgst -= cgstToIgst;
  }

  // STEP 3: SGST/UTGST ITC can ONLY be used after IGST ITC is completely exhausted
  // 3a. SGST ITC -> Output SGST
  if (remItcSgst > 0 && remOutSgst > 0) {
    const sgstToSgst = Math.min(remItcSgst, remOutSgst);
    utilised.sgstAgainstSgst = sgstToSgst;
    remItcSgst -= sgstToSgst;
    remOutSgst -= sgstToSgst;
  }

  // 3b. Excess SGST ITC -> Output IGST (NEVER against Output CGST)
  if (remItcSgst > 0 && remOutIgst > 0) {
    const sgstToIgst = Math.min(remItcSgst, remOutIgst);
    utilised.sgstAgainstIgst = sgstToIgst;
    remItcSgst -= sgstToIgst;
    remOutIgst -= sgstToIgst;
  }

  const totalNetCashPayablePaise = remOutIgst + remOutCgst + remOutSgst;
  const totalItcUtilisedPaise =
    utilised.igstAgainstIgst +
    utilised.igstAgainstCgst +
    utilised.igstAgainstSgst +
    utilised.cgstAgainstCgst +
    utilised.cgstAgainstIgst +
    utilised.sgstAgainstSgst +
    utilised.sgstAgainstIgst;

  return {
    outputTaxPaise: {
      igst: Math.round(outputIgstPaise),
      cgst: Math.round(outputCgstPaise),
      sgst: Math.round(outputSgstPaise),
      total: Math.round(outputIgstPaise + outputCgstPaise + outputSgstPaise),
    },
    eligibleItcPaise: {
      igst: Math.round(availableIgstItcPaise),
      cgst: Math.round(availableCgstItcPaise),
      sgst: Math.round(availableSgstItcPaise),
      total: Math.round(availableIgstItcPaise + availableCgstItcPaise + availableSgstItcPaise),
    },
    blockedItcPaise: Math.round(blockedItcPaise),
    ineligibleItcPaise: Math.round(ineligibleItcPaise),
    itcUtilisedDetails: utilised,
    totalItcUtilisedPaise,
    remainingItcPaise: {
      igst: remItcIgst,
      cgst: remItcCgst,
      sgst: remItcSgst,
      total: remItcIgst + remItcCgst + remItcSgst,
    },
    netCashPayablePaise: {
      igst: remOutIgst,
      cgst: remOutCgst,
      sgst: remOutSgst,
      total: totalNetCashPayablePaise,
    },
    statutoryRuleNote:
      'Set-off computed strictly per Section 49(5) of the CGST Act & Rule 88A: IGST credit exhausted first across IGST, CGST, and SGST; CGST and SGST credits strictly restricted from cross-utilization.',
  };
}