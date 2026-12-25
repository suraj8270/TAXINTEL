import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateGstLine, validateGstin } from '../engines/gstEngine.js';
import { toPaise } from '../engines/moneyUtils.js';

test('Intra-state ₹10,000 at 18% splits into ₹900 CGST + ₹900 SGST', () => {
  const res = calculateGstLine({
    taxableValue: 10000,
    gstRate: 18,
    supplierStateCode: '29', // Karnataka
    placeOfSupplyStateCode: '29', // Karnataka
  });

  assert.equal(res.supplyType, 'intra_state');
  assert.equal(res.localTaxLabel, 'SGST');
  assert.equal(res.totalGstPaise, toPaise(1800));
  assert.equal(res.cgstPaise, toPaise(900));
  assert.equal(res.sgstOrUtgstPaise, toPaise(900));
  assert.equal(res.igstPaise, 0);
  assert.equal(res.totalInvoiceValuePaise, toPaise(11800));
});

test('Inter-state ₹10,000 at 18% charges ₹1,800 IGST', () => {
  const res = calculateGstLine({
    taxableValue: 10000,
    gstRate: 18,
    supplierStateCode: '29', // Karnataka
    placeOfSupplyStateCode: '27', // Maharashtra
  });

  assert.equal(res.supplyType, 'inter_state');
  assert.equal(res.igstPaise, toPaise(1800));
  assert.equal(res.cgstPaise, 0);
  assert.equal(res.sgstOrUtgstPaise, 0);
});

test('Intra-UT supply in Chandigarh (04) labels local tax as UTGST', () => {
  const res = calculateGstLine({
    taxableValue: 5000,
    gstRate: 12,
    supplierStateCode: '04',
    placeOfSupplyStateCode: '04',
  });

  assert.equal(res.supplyType, 'intra_ut');
  assert.equal(res.localTaxLabel, 'UTGST');
  assert.equal(res.cgstPaise, toPaise(300));
  assert.equal(res.sgstOrUtgstPaise, toPaise(300));
});

test('SEZ supply within same state is treated as Inter-State IGST', () => {
  const res = calculateGstLine({
    taxableValue: 20000,
    gstRate: 18,
    supplierStateCode: '29',
    placeOfSupplyStateCode: '29',
    isSezSupply: true,
  });

  assert.equal(res.supplyType, 'inter_state');
  assert.equal(res.igstPaise, toPaise(3600));
});

test('Invalid GST rate and malformed GSTIN are caught cleanly', () => {
  assert.throws(() =>
    calculateGstLine({
      taxableValue: 1000,
      gstRate: 14,
      supplierStateCode: '29',
      placeOfSupplyStateCode: '29',
    })
  );

  const badGstin = validateGstin('27ABCDE1234F1Z5', '29');
  assert.equal(badGstin.valid, false);
});