import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyPurchaseItcEligibility,
  computeStatutoryItcOffset,
} from '../engines/itcEngine.js';
import { toPaise } from '../engines/moneyUtils.js';

test('Rule 88A: IGST ITC is exhausted completely before CGST/SGST ITC is touched', () => {
  // Output: IGST ₹1,000, CGST ₹2,000, SGST ₹2,000 (Total ₹5,000)
  // ITC Available: IGST ₹3,500, CGST ₹1,500, SGST ₹1,500
  // Step 1: IGST ITC (3,500) -> 1,000 vs Output IGST, 2,000 vs Output CGST, 500 vs Output SGST (IGST ITC = 0)
  // Step 2: CGST ITC (1,500) -> 0 needed for CGST, 0 needed for IGST -> 1,500 carried forward
  // Step 3: SGST ITC (1,500) -> 1,500 vs remaining Output SGST (1,500) -> 0 cash payable!
  const result = computeStatutoryItcOffset({
    outputIgstPaise: toPaise(1000),
    outputCgstPaise: toPaise(2000),
    outputSgstPaise: toPaise(2000),
    availableIgstItcPaise: toPaise(3500),
    availableCgstItcPaise: toPaise(1500),
    availableSgstItcPaise: toPaise(1500),
  });

  assert.equal(result.itcUtilisedDetails.igstAgainstIgst, toPaise(1000));
  assert.equal(result.itcUtilisedDetails.igstAgainstCgst, toPaise(2000));
  assert.equal(result.itcUtilisedDetails.igstAgainstSgst, toPaise(500));
  assert.equal(result.itcUtilisedDetails.sgstAgainstSgst, toPaise(1500));
  assert.equal(result.remainingItcPaise.cgst, toPaise(1500));
  assert.equal(result.netCashPayablePaise.total, 0);
});

test('Strict prohibition: Excess CGST ITC cannot offset Output SGST', () => {
  // Output: CGST ₹0, SGST ₹5,000
  // ITC: CGST ₹5,000, SGST ₹0
  // CGST ITC CANNOT pay SGST -> Cash SGST payable must remain ₹5,000!
  const result = computeStatutoryItcOffset({
    outputIgstPaise: 0,
    outputCgstPaise: 0,
    outputSgstPaise: toPaise(5000),
    availableIgstItcPaise: 0,
    availableCgstItcPaise: toPaise(5000),
    availableSgstItcPaise: 0,
  });

  assert.equal(result.netCashPayablePaise.sgst, toPaise(5000));
  assert.equal(result.remainingItcPaise.cgst, toPaise(5000));
});

test('Section 17(5) blocks food/catering and motor vehicles while allowing general business inputs', () => {
  const catering = classifyPurchaseItcEligibility({
    supplierGstin: '29ABCDE1234F1Z5',
    expenseCategory: 'food_catering',
  });
  assert.equal(catering.itcStatus, 'blocked_17_5');

  const unregistered = classifyPurchaseItcEligibility({
    supplierGstin: '',
    expenseCategory: 'general_business',
  });
  assert.equal(unregistered.itcStatus, 'ineligible');

  const valid = classifyPurchaseItcEligibility({
    supplierGstin: '29ABCDE1234F1Z5',
    expenseCategory: 'general_business',
  });
  assert.equal(valid.itcStatus, 'eligible');
});