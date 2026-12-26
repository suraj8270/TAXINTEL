import mongoose from 'mongoose';
import BusinessProfile from '../models/BusinessProfile.js';
import SalesInvoice from '../models/SalesInvoice.js';
import PurchaseInvoice from '../models/PurchaseInvoice.js';
import CalculationHistory from '../models/CalculationHistory.js';
import { calculateGstLine, validateGstin } from '../engines/gstEngine.js';
import { classifyPurchaseItcEligibility, computeStatutoryItcOffset } from '../engines/itcEngine.js';
import { calculateBusinessPresumptiveTax } from '../engines/businessTaxEngine.js';
import { toPaise } from '../engines/moneyUtils.js';

/**
 * Natural numeric comparator for invoice numbers so INV-2 comes before INV-10.
 */
function compareInvoiceNumbers(a, b) {
  return String(a || '').localeCompare(String(b || ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

function normalizeSupplyType(raw) {
  const s = String(raw || '').toLowerCase();
  if (s.includes('inter')) return 'inter_state';
  if (s.includes('ut')) return 'intra_ut';
  return 'intra_state';
}

function normalizeItcStatus(raw) {
  const s = String(raw || '').toLowerCase();
  if (s.includes('block')) return 'blocked_17_5';
  if (s.includes('inelig')) return 'ineligible';
  return 'eligible';
}

function formatOffsetLedgerResponse(offset) {
  return {
    ...offset,
    outputIgstPaise: offset.outputTaxPaise.igst,
    outputCgstPaise: offset.outputTaxPaise.cgst,
    outputSgstPaise: offset.outputTaxPaise.sgst,
    inputIgstPaise: offset.eligibleItcPaise.igst,
    inputCgstPaise: offset.eligibleItcPaise.cgst,
    inputSgstPaise: offset.eligibleItcPaise.sgst,
    utilized: {
      igstToIgst: offset.itcUtilisedDetails.igstAgainstIgst,
      igstToCgst: offset.itcUtilisedDetails.igstAgainstCgst,
      igstToSgst: offset.itcUtilisedDetails.igstAgainstSgst,
      cgstToCgst: offset.itcUtilisedDetails.cgstAgainstCgst,
      cgstToIgst: offset.itcUtilisedDetails.cgstAgainstIgst,
      sgstToSgst: offset.itcUtilisedDetails.sgstAgainstSgst,
      sgstToIgst: offset.itcUtilisedDetails.sgstAgainstIgst,
    },
    remainingItcPaise: offset.remainingItcPaise.total,
    remainingItcBreakdownPaise: offset.remainingItcPaise,
    cashPayableIgstPaise: offset.netCashPayablePaise.igst,
    cashPayableCgstPaise: offset.netCashPayablePaise.cgst,
    cashPayableSgstPaise: offset.netCashPayablePaise.sgst,
    totalCashPayablePaise: offset.netCashPayablePaise.total,
  };
}

async function resolveBusinessProfileId(userId) {
  if (!userId || mongoose.connection.readyState !== 1) return null;
  let profile = await BusinessProfile.findOne({ userId }).lean();
  if (!profile) {
    profile = await BusinessProfile.create({
      userId,
      legalName: 'TaxIntel Enterprise',
      stateCode: '29',
      entityType: 'proprietorship',
      turnoverCategory: 'msme_44ad',
    });
  }
  return profile._id;
}

export async function getBusinessDashboard(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({
        success: true,
        summary: {
          businessProfile: null,
          totalOutputGstPaise: 0,
          eligibleItcPaise: 0,
          blockedItcCount: 0,
          estimatedNetGstPaise: 0,
        },
      });
    }

    const [profile, sales, purchases] = await Promise.all([
      BusinessProfile.findOne({ userId: req.user._id }).lean(),
      SalesInvoice.find({ userId: req.user._id }).lean(),
      PurchaseInvoice.find({ userId: req.user._id }).lean(),
    ]);

    const eligiblePurchases = purchases.filter(
      (p) => normalizeItcStatus(p.itcStatus) === 'eligible'
    );
    const blockedItcCount = purchases.filter(
      (p) => normalizeItcStatus(p.itcStatus) !== 'eligible'
    ).length;

    // Use statutory Rule 88A / Section 49(5) set-off (NO illegal CGST <-> SGST cross-utilization)
    const offset = computeStatutoryItcOffset({
      outputIgstPaise: sales.reduce((s, x) => s + (x.igstPaise || 0), 0),
      outputCgstPaise: sales.reduce((s, x) => s + (x.cgstPaise || 0), 0),
      outputSgstPaise: sales.reduce((s, x) => s + (x.sgstPaise || 0), 0),
      availableIgstItcPaise: eligiblePurchases.reduce((s, x) => s + (x.igstPaise || 0), 0),
      availableCgstItcPaise: eligiblePurchases.reduce((s, x) => s + (x.cgstPaise || 0), 0),
      availableSgstItcPaise: eligiblePurchases.reduce((s, x) => s + (x.sgstPaise || 0), 0),
    });

    res.status(200).json({
      success: true,
      summary: {
        businessProfile: profile,
        totalOutputGstPaise: offset.outputTaxPaise.total,
        eligibleItcPaise: offset.eligibleItcPaise.total,
        blockedItcCount,
        estimatedNetGstPaise: offset.netCashPayablePaise.total,
        remainingItcPaise: offset.remainingItcPaise.total,
        netCashBreakdownPaise: offset.netCashPayablePaise,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getBusinessProfile(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({ success: true, profile: null });
    }
    const profile = await BusinessProfile.findOne({ userId: req.user._id }).lean();
    res.status(200).json({ success: true, profile });
  } catch (error) {
    next(error);
  }
}

export async function updateBusinessProfile(req, res, next) {
  try {
    const b = req.body || {};
    const gstinCheck = validateGstin(b.gstin, b.stateCode || null);
    if (b.gstin && !gstinCheck.valid) {
      return res.status(400).json({ success: false, message: gstinCheck.error });
    }
    const normalizedPan = (b.pan || '').trim().toUpperCase();
    if (normalizedPan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(normalizedPan)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid PAN format (expected 10 characters like ABCDE1234F).',
      });
    }

    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({ success: true, profile: b });
    }

    const profile = await BusinessProfile.findOneAndUpdate(
      { userId: req.user._id },
      {
        $set: {
          userId: req.user._id,
          legalName: b.legalName || 'TaxIntel Enterprise',
          tradeName: b.tradeName || '',
          gstin: gstinCheck.normalized,
          pan: normalizedPan,
          stateCode: b.stateCode || '29',
          entityType: b.entityType || 'proprietorship',
          turnoverCategory: b.turnoverCategory || 'msme_44ad',
        },
      },
      { upsert: true, new: true }
    );

    res.status(200).json({ success: true, profile });
  } catch (error) {
    next(error);
  }
}

export async function listSalesInvoices(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({ success: true, invoices: [] });
    }
    const invoices = await SalesInvoice.find({ userId: req.user._id }).lean();
    // Sort strictly by invoice number in natural numeric order (INV-2 before INV-10)
    invoices.sort((a, b) => compareInvoiceNumbers(a.invoiceNumber, b.invoiceNumber));
    res.status(200).json({ success: true, invoices });
  } catch (error) {
    next(error);
  }
}

export async function createSalesInvoice(req, res, next) {
  try {
    const b = req.body || {};
    const taxableNum = Number(b.taxableValue);
    if (!Number.isFinite(taxableNum) || taxableNum <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Taxable value must be a positive number greater than ₹0.',
      });
    }

    const customerGstinCheck = validateGstin(b.customerGstin || '');
    if (b.customerGstin && !customerGstinCheck.valid) {
      return res.status(400).json({
        success: false,
        message: `Customer GSTIN invalid: ${customerGstinCheck.error}`,
      });
    }

    const breakdown = calculateGstLine({
      taxableValue: taxableNum,
      gstRate: b.gstRate,
      supplierStateCode: b.supplierStateCode || '29',
      placeOfSupplyStateCode: b.placeOfSupplyStateCode || '29',
      isSezSupply: Boolean(b.isSezSupply),
      isReverseCharge: Boolean(b.isReverseCharge),
    });

    const businessId = await resolveBusinessProfileId(req.user?._id);
    const period = b.financialYear || b.taxPeriod || '2026-27';
    const rawInvNo = String(b.invoiceNumber || '').trim();
    const invoiceNumber = rawInvNo || `INV-${Date.now().toString().slice(-6)}`;

    // Check duplicate invoice number in the same financial year/period
    if (mongoose.connection.readyState === 1 && req.user?._id) {
      const duplicate = await SalesInvoice.findOne({
        userId: req.user._id,
        taxPeriod: period,
        invoiceNumber,
      }).lean();
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Duplicate invoice number "${invoiceNumber}" already exists for ${period}. Please use a unique invoice number.`,
        });
      }
    }

    const verificationNotes = Array.isArray(b.verificationNotes) ? b.verificationNotes : [];
    const verificationStatus = ['verified', 'warning', 'error'].includes(b.verificationStatus)
      ? b.verificationStatus
      : 'verified';

    const payload = {
      userId: req.user?._id,
      businessId,
      invoiceNumber,
      invoiceDate: String(b.invoiceDate || '').trim(),
      customerName: String(b.customerName || 'B2B Client').trim(),
      customerGstin: customerGstinCheck.normalized,
      financialYear: period,
      taxPeriod: period,
      hsnSac: String(b.hsnSac || '').trim(),
      supplierStateCode: b.supplierStateCode || '29',
      placeOfSupplyStateCode: b.placeOfSupplyStateCode || '29',
      isSezSupply: Boolean(b.isSezSupply),
      isReverseCharge: Boolean(b.isReverseCharge),
      supplyType: normalizeSupplyType(breakdown.supplyType),
      localTaxLabel: breakdown.localTaxLabel,
      gstRate: Number(b.gstRate ?? 18),
      taxableValuePaise: breakdown.taxableValuePaise,
      cgstPaise: breakdown.cgstPaise,
      sgstPaise: breakdown.sgstOrUtgstPaise,
      igstPaise: breakdown.igstPaise,
      totalGstPaise: breakdown.totalGstPaise,
      totalInvoiceValuePaise: breakdown.totalInvoiceValuePaise,
      sourceType: ['manual', 'pdf_upload', 'excel_import'].includes(b.sourceType)
        ? b.sourceType
        : 'manual',
      verificationStatus,
      verificationNotes,
    };

    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(201).json({ success: true, invoice: payload });
    }

    const invoice = await SalesInvoice.create(payload);
    res.status(201).json({ success: true, invoice });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: `Invoice number "${req.body?.invoiceNumber || ''}" already exists for this financial year. Enter a unique invoice number.`,
      });
    }
    next(error);
  }
}

export async function deleteSalesInvoice(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({ success: true });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid sales invoice ID.' });
    }
    const deleted = await SalesInvoice.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Sales invoice not found.' });
    }
    res.status(200).json({ success: true, id: req.params.id });
  } catch (error) {
    next(error);
  }
}

export async function listPurchaseInvoices(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({ success: true, invoices: [] });
    }
    const invoices = await PurchaseInvoice.find({ userId: req.user._id }).lean();
    invoices.sort((a, b) => compareInvoiceNumbers(a.invoiceNumber, b.invoiceNumber));
    res.status(200).json({ success: true, invoices });
  } catch (error) {
    next(error);
  }
}

export async function createPurchaseInvoice(req, res, next) {
  try {
    const b = req.body || {};
    const taxableNum = Number(b.taxableValue);
    if (!Number.isFinite(taxableNum) || taxableNum <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Taxable value must be a positive number greater than ₹0.',
      });
    }

    const supplierGstinCheck = validateGstin(b.supplierGstin || '', b.supplierStateCode || null);
    if (b.supplierGstin && !supplierGstinCheck.valid) {
      return res.status(400).json({
        success: false,
        message: `Supplier GSTIN invalid: ${supplierGstinCheck.error}`,
      });
    }

    const breakdown = calculateGstLine({
      taxableValue: taxableNum,
      gstRate: b.gstRate,
      supplierStateCode: b.supplierStateCode || '29',
      placeOfSupplyStateCode: b.placeOfSupplyStateCode || '29',
      isSezSupply: Boolean(b.isSezSupply),
      isReverseCharge: Boolean(b.isReverseCharge),
    });

    const category = b.expenseCategory || 'general_business';
    const isExplicitlyBlocked = b.isBlocked17_5 === true || b.isBlocked17_5 === 'true';

    // Use statutory itcEngine classification (supports Sec 16(2), Sec 17(1), Sec 17(5), Composition)
    const itcEval = isExplicitlyBlocked
      ? {
          itcStatus: 'blocked_17_5',
          reason: `Explicitly marked as Blocked Input Tax Credit under Section 17(5) (${category.replace(/_/g, ' ')}).`,
        }
      : classifyPurchaseItcEligibility({
          supplierGstin: supplierGstinCheck.normalized,
          expenseCategory: category,
          isCompositionSupplier: Boolean(b.isCompositionSupplier),
          isPersonalUse: Boolean(b.isPersonalUse),
        });

    const businessId = await resolveBusinessProfileId(req.user?._id);
    const period = b.financialYear || b.taxPeriod || '2026-27';
    const rawInvNo = String(b.invoiceNumber || '').trim();
    const invoiceNumber = rawInvNo || `PUR-${Date.now().toString().slice(-6)}`;

    if (mongoose.connection.readyState === 1 && req.user?._id) {
      const duplicate = await PurchaseInvoice.findOne({
        userId: req.user._id,
        taxPeriod: period,
        invoiceNumber,
      }).lean();
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Duplicate purchase invoice number "${invoiceNumber}" already exists for ${period}.`,
        });
      }
    }

    const payload = {
      userId: req.user?._id,
      businessId,
      invoiceNumber,
      invoiceDate: String(b.invoiceDate || '').trim(),
      supplierName: String(b.supplierName || 'Vendor Supplier').trim(),
      supplierGstin: supplierGstinCheck.normalized,
      financialYear: period,
      taxPeriod: period,
      hsnSac: String(b.hsnSac || '').trim(),
      supplierStateCode: b.supplierStateCode || '29',
      placeOfSupplyStateCode: b.placeOfSupplyStateCode || '29',
      isSezSupply: Boolean(b.isSezSupply),
      isReverseCharge: Boolean(b.isReverseCharge),
      supplyType: normalizeSupplyType(breakdown.supplyType),
      localTaxLabel: breakdown.localTaxLabel,
      expenseCategory: category,
      itcStatus: itcEval.itcStatus,
      blockedReason: itcEval.itcStatus === 'eligible' ? '' : itcEval.reason,
      gstRate: Number(b.gstRate ?? 18),
      taxableValuePaise: breakdown.taxableValuePaise,
      cgstPaise: breakdown.cgstPaise,
      sgstPaise: breakdown.sgstOrUtgstPaise,
      igstPaise: breakdown.igstPaise,
      totalGstPaise: breakdown.totalGstPaise,
      totalInvoiceValuePaise: breakdown.totalInvoiceValuePaise,
      sourceType: ['manual', 'pdf_upload', 'excel_import'].includes(b.sourceType)
        ? b.sourceType
        : 'manual',
      verificationStatus: Array.isArray(b.verificationNotes) && b.verificationNotes.length > 0
        ? b.verificationStatus || 'warning'
        : 'verified',
      verificationNotes: Array.isArray(b.verificationNotes) ? b.verificationNotes : [],
    };

    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(201).json({ success: true, invoice: payload });
    }

    const invoice = await PurchaseInvoice.create(payload);
    res.status(201).json({ success: true, invoice });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: `Purchase invoice number "${req.body?.invoiceNumber || ''}" already exists for this financial year.`,
      });
    }
    next(error);
  }
}

export async function deletePurchaseInvoice(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({ success: true });
    }
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid purchase invoice ID.' });
    }
    const deleted = await PurchaseInvoice.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Purchase invoice not found.' });
    }
    res.status(200).json({ success: true, id: req.params.id });
  } catch (error) {
    next(error);
  }
}

export async function calculateItcOffsetLedger(req, res, next) {
  try {
    const b = req.body || {};

    if (b.useSavedLedger && mongoose.connection.readyState === 1 && req.user?._id) {
      const filter = { userId: req.user._id };
      if (b.taxPeriod) filter.taxPeriod = b.taxPeriod;

      const [sales, purchases] = await Promise.all([
        SalesInvoice.find(filter).lean(),
        PurchaseInvoice.find(filter).lean(),
      ]);

      const eligiblePurchases = purchases.filter(
        (p) => normalizeItcStatus(p.itcStatus) === 'eligible'
      );
      const blockedItcPaise = purchases
        .filter((p) => normalizeItcStatus(p.itcStatus) === 'blocked_17_5')
        .reduce((s, x) => s + (x.totalGstPaise || 0), 0);
      const ineligibleItcPaise = purchases
        .filter((p) => normalizeItcStatus(p.itcStatus) === 'ineligible')
        .reduce((s, x) => s + (x.totalGstPaise || 0), 0);

      const offset = computeStatutoryItcOffset({
        outputIgstPaise: sales.reduce((s, x) => s + (x.igstPaise || 0), 0),
        outputCgstPaise: sales.reduce((s, x) => s + (x.cgstPaise || 0), 0),
        outputSgstPaise: sales.reduce((s, x) => s + (x.sgstPaise || 0), 0),
        availableIgstItcPaise: eligiblePurchases.reduce((s, x) => s + (x.igstPaise || 0), 0),
        availableCgstItcPaise: eligiblePurchases.reduce((s, x) => s + (x.cgstPaise || 0), 0),
        availableSgstItcPaise: eligiblePurchases.reduce((s, x) => s + (x.sgstPaise || 0), 0),
        blockedItcPaise,
        ineligibleItcPaise,
      });

      return res.status(200).json({ success: true, ledger: formatOffsetLedgerResponse(offset) });
    }

    const offset = computeStatutoryItcOffset({
      outputIgstPaise: b.outputIgstPaise ?? toPaise(b.outputIgst || 0),
      outputCgstPaise: b.outputCgstPaise ?? toPaise(b.outputCgst || 0),
      outputSgstPaise: b.outputSgstPaise ?? toPaise(b.outputSgst || 0),
      availableIgstItcPaise: b.inputIgstPaise ?? b.availableIgstItcPaise ?? toPaise(b.inputIgst || 0),
      availableCgstItcPaise: b.inputCgstPaise ?? b.availableCgstItcPaise ?? toPaise(b.inputCgst || 0),
      availableSgstItcPaise: b.inputSgstPaise ?? b.availableSgstItcPaise ?? toPaise(b.inputSgst || 0),
    });

    res.status(200).json({ success: true, ledger: formatOffsetLedgerResponse(offset) });
  } catch (error) {
    next(error);
  }
}

export async function computeAndSaveBusinessIncomeTax(req, res, next) {
  try {
    const result = calculateBusinessPresumptiveTax(req.body || {});
    const active =
      result.recommendedBasis === 'actual_books' ? result.actualBooks : result.presumptive;

    if (mongoose.connection.readyState === 1 && req.user?._id) {
      await CalculationHistory.create({
        userId: req.user._id,
        workspaceRole: ['individual', 'business', 'ca'].includes(req.body?.workspaceRole)
          ? req.body.workspaceRole
          : req.user.role || 'business',
        engineType: 'business_44ad',
        taxYear: result.taxYear || req.body?.taxYear || '2026-27',
        summary: `Business Sec 58 / 44AD (${result.taxYear || '2026-27'}) • Basis: ${String(
          result.recommendedBasis || 'presumptive_44ad'
        ).toUpperCase()}`,
        grossIncomePaise: result.eligibility?.totalTurnoverPaise ?? 0,
        netTaxPayablePaise: active?.totalTaxPayablePaise ?? 0,
        payload: req.body || {},
        resultSnapshot: result,
      });
    }

    res.status(200).json({ success: true, result });
  } catch (error) {
    next(error);
  }
}
