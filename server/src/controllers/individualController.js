import mongoose from 'mongoose';
import CalculationHistory from '../models/CalculationHistory.js';
import { calculateIncomeTax } from '../engines/incomeTaxEngine.js';
import { calculateFreelancerTax } from '../engines/freelancerTaxEngine.js';
import { calculateAdvanceTaxSchedule } from '../engines/advanceTaxEngine.js';

export async function computeAndSaveIncomeTax(req, res, next) {
  try {
    const calculation = calculateIncomeTax(req.body || {});
    const rec =
      calculation.recommendedRegime === 'old' ? calculation.oldRegime : calculation.newRegime;

    if (mongoose.connection.readyState === 1 && req.user?._id) {
      await CalculationHistory.create({
        userId: req.user._id,
        workspaceRole: ['individual', 'business', 'ca'].includes(req.body?.workspaceRole)
          ? req.body.workspaceRole
          : req.user.role || 'individual',
        engineType: 'income_tax',
        taxYear: calculation.taxYear || req.body?.taxYear || '2026-27',
        summary: `Income Tax (${calculation.taxYear || '2026-27'}) • Recommended: ${String(
          calculation.recommendedRegime || 'new'
        ).toUpperCase()}`,
        grossIncomePaise: rec?.grossIncomePaise ?? 0,
        netTaxPayablePaise: rec?.totalTaxPayablePaise ?? 0,
        payload: req.body || {},
        resultSnapshot: calculation,
      });
    }

    res.status(200).json({ success: true, calculation });
  } catch (error) {
    next(error);
  }
}

export async function computeAndSaveFreelancerTax(req, res, next) {
  try {
    const result = calculateFreelancerTax(req.body || {});
    const activeBasis =
      result.recommendedBasis === 'actual_books' ? result.actualBooks : result.presumptive;

    if (mongoose.connection.readyState === 1 && req.user?._id) {
      await CalculationHistory.create({
        userId: req.user._id,
        workspaceRole: ['individual', 'business', 'ca'].includes(req.body?.workspaceRole)
          ? req.body.workspaceRole
          : req.user.role || 'individual',
        engineType: 'freelancer_44ada',
        taxYear: result.taxYear || req.body?.taxYear || '2026-27',
        summary: `Freelancer 44ADA (${result.taxYear || '2026-27'}) • Basis: ${String(
          result.recommendedBasis || 'presumptive_44ada'
        ).toUpperCase()}`,
        grossIncomePaise: result.eligibility?.grossReceiptsPaise ?? 0,
        netTaxPayablePaise: activeBasis?.totalTaxPayablePaise ?? 0,
        payload: req.body || {},
        resultSnapshot: result,
      });
    }

    res.status(200).json({ success: true, result });
  } catch (error) {
    next(error);
  }
}

export async function computeAndSaveAdvanceTax(req, res, next) {
  try {
    const b = req.body || {};
    const schedule = calculateAdvanceTaxSchedule(b);

    if (mongoose.connection.readyState === 1 && req.user?._id) {
      await CalculationHistory.create({
        userId: req.user._id,
        workspaceRole: ['individual', 'business', 'ca'].includes(req.body?.workspaceRole)
          ? req.body.workspaceRole
          : req.user.role || 'individual',
        engineType: 'advance_tax',
        taxYear: schedule.taxYear,
        summary: `Advance Tax (${schedule.taxYear}) • Net Liability: ${Math.round(
          schedule.netAdvanceTaxPayablePaise / 100
        )} INR`,
        grossIncomePaise: schedule.estimatedAnnualTaxPaise,
        netTaxPayablePaise:
          schedule.netAdvanceTaxPayablePaise +
          schedule.interest234BPaise +
          schedule.interest234CPaise,
        payload: b,
        resultSnapshot: schedule,
      });
    }

    res.status(200).json({ success: true, schedule });
  } catch (error) {
    next(error);
  }
}

export async function getIndividualDashboard(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({
        success: true,
        summary: {
          latestGrossIncomePaise: 0,
          latestTaxYear: '2026-27',
          recommendedRegime: 'new',
          recommendedTaxPaise: 0,
          savedCalculationsCount: 0,
        },
      });
    }

    const items = await CalculationHistory.find({
      userId: req.user._id,
      workspaceRole: 'individual',
      engineType: { $in: ['income_tax', 'freelancer_44ada', 'advance_tax'] },
    })
      .sort({ createdAt: -1 })
      .lean();

    const latest = items[0] || null;
    const snap = latest?.resultSnapshot || {};

    res.status(200).json({
      success: true,
      summary: {
        latestGrossIncomePaise: latest?.grossIncomePaise ?? 0,
        latestTaxYear: latest?.taxYear || '2026-27',
        recommendedRegime: snap.recommendedRegime || 'new',
        recommendedTaxPaise: latest?.netTaxPayablePaise ?? 0,
        savedCalculationsCount: items.length,
      },
    });
  } catch (error) {
    next(error);
  }
}