import mongoose from 'mongoose';
import CalculationHistory from '../models/CalculationHistory.js';
import SalesInvoice from '../models/SalesInvoice.js';
import PurchaseInvoice from '../models/PurchaseInvoice.js';
import { computeStatutoryItcOffset } from '../engines/itcEngine.js';

function resolveSenderType(record) {
  const engine = String(record?.engineType || '').toLowerCase();
  const ws = String(record?.workspaceRole || '').toLowerCase();
  if (engine === 'freelancer_44ada') return 'Freelancer';
  if (engine === 'business_44ad' || engine === 'gst_itc' || ws === 'business') return 'Business';
  if (ws === 'ca') return 'CA Portal';
  return 'Individual';
}

export async function getCaReviewQueue(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({ success: true, items: [] });
    }

    // Only explicitly submitted items appear in Review Queue (regular calculations stay in History only)
    const records = await CalculationHistory.find({
      userId: req.user._id,
      submittedForReview: true,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('userId', 'fullName email role')
      .lean();

    const items = records.map((r) => ({
      _id: r._id,
      itemType: 'calculation',
      clientName: r.userId?.fullName || 'Client Taxpayer',
      userEmail: r.userId?.email || '',
      workspaceRole: r.workspaceRole || 'individual',
      senderType: resolveSenderType(r),
      taxYear: r.taxYear || '2026-27',
      category: r.engineType || 'income_tax',
      summary: r.summary || 'Tax computation',
      amountPaise: r.netTaxPayablePaise ?? 0,
      reviewStatus: r.reviewStatus || 'pending',
      reviewRemarks: r.reviewRemarks || '',
      referenceLabel: r.summary || String(r._id),
    }));

    res.status(200).json({ success: true, items });
  } catch (error) {
    next(error);
  }
}

export async function submitCaReviewDecision(req, res, next) {
  try {
    const { targetId, status, remarks } = req.body || {};
    if (!targetId || !['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Provide a valid targetId and status (approved or rejected).',
      });
    }

    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, status });
    }

    if (!mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({ success: false, message: 'Invalid review item ID.' });
    }

    const updated = await CalculationHistory.findOneAndUpdate(
      { _id: targetId, userId: req.user._id },
      {
        $set: {
          reviewStatus: status,
          reviewRemarks: remarks || '',
          reviewedBy: req.user?._id,
          reviewedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Review item not found.' });
    }

    res.status(200).json({ success: true, item: updated });
  } catch (error) {
    next(error);
  }
}

export async function submitCalculationForReview(req, res, next) {
  try {
    const id = req.params.id || req.body?.targetId;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid calculation ID.' });
    }
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true });
    }
    const updated = await CalculationHistory.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      { $set: { submittedForReview: true, reviewStatus: 'pending' } },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Calculation record not found.' });
    }
    res.status(200).json({ success: true, item: updated });
  } catch (error) {
    next(error);
  }
}

export async function listCalculationHistory(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({ success: true, history: [] });
    }

    // Strict per-user AND per-workspace isolation so Individual, Business & CA histories stay separate
    const requestedWs = String(req.query?.workspace || '').toLowerCase();
    const activeWorkspace = ['individual', 'business', 'ca'].includes(requestedWs)
      ? requestedWs
      : req.user.role || 'individual';

    const query = { userId: req.user._id, workspaceRole: activeWorkspace };
    if (req.query?.taxYear && req.query.taxYear !== 'all') {
      query.taxYear = req.query.taxYear;
    }

    const history = await CalculationHistory.find(query).sort({ createdAt: -1 }).limit(100).lean();
    res.status(200).json({ success: true, history });
  } catch (error) {
    next(error);
  }
}

export async function getAuditReportSummary(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({
        success: true,
        report: {
          totalCalculations: 0,
          totalOutputGstPaise: 0,
          eligibleItcPaise: 0,
          netGstPayablePaise: 0,
        },
      });
    }

    // Strict per-user & per-workspace privacy for summary counts
    const requestedWs = String(req.query?.workspace || '').toLowerCase();
    const activeWorkspace = ['individual', 'business', 'ca'].includes(requestedWs)
      ? requestedWs
      : req.user.role || 'individual';
    const userFilter = { userId: req.user._id };

    const [totalCalculations, sales, purchases] = await Promise.all([
      CalculationHistory.countDocuments({ ...userFilter, workspaceRole: activeWorkspace }),
      SalesInvoice.find(userFilter).lean(),
      PurchaseInvoice.find(userFilter).lean(),
    ]);

    const eligiblePurchases = purchases.filter(
      (p) => String(p.itcStatus || '').toLowerCase() === 'eligible'
    );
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
      report: {
        totalCalculations,
        totalOutputGstPaise: offset.outputTaxPaise.total,
        eligibleItcPaise: offset.eligibleItcPaise.total,
        netGstPayablePaise: offset.netCashPayablePaise.total,
      },
    });
  } catch (error) {
    next(error);
  }
}