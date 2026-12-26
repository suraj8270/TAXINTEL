import mongoose from 'mongoose';
import User from '../models/User.js';
import CalculationHistory from '../models/CalculationHistory.js';
import CaRequest from '../models/CaRequest.js';

/**
 * Lists public CA profiles (name, email, workspace badge) so Freelancers & Businesses
 * can pick the Chartered Accountant they want to ask for review or message.
 */
export async function listCaProfiles(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, cas: [] });
    }

    const users = await User.find({
      $or: [{ role: 'ca' }, { canAccessCa: true }],
    })
      .select('fullName email role canAccessCa createdAt')
      .sort({ fullName: 1 })
      .lean();

    const cas = users.map((u) => ({
      _id: u._id,
      fullName: u.fullName || u.email?.split('@')[0] || 'Chartered Accountant',
      email: u.email || '',
      isSelf: String(u._id) === String(req.user?._id || ''),
      specializations: ['Income Tax & 5-Head', '44ADA / 44AD', 'GST & ITC', 'Tax Audit'],
    }));

    res.status(200).json({ success: true, cas });
  } catch (error) {
    next(error);
  }
}

/**
 * Sends a review request + message from an Individual/Freelancer/Business to a specific chosen CA.
 */
export async function createCaRequest(req, res, next) {
  try {
    const { caId, message, calculationId, senderType, taxYear } = req.body || {};
    const cleanMsg = String(message || '').trim();

    if (!caId || !mongoose.isValidObjectId(caId)) {
      return res.status(400).json({ success: false, message: 'Please select a valid CA profile.' });
    }
    if (cleanMsg.length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a message or question for the CA (at least 3 characters).',
      });
    }
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(503).json({
        success: false,
        message: 'Database is currently unavailable. Please try again shortly.',
      });
    }

    const targetCa = await User.findById(caId).select('fullName email role canAccessCa').lean();
    if (!targetCa || (targetCa.role !== 'ca' && !targetCa.canAccessCa)) {
      return res.status(404).json({ success: false, message: 'Selected CA profile was not found.' });
    }

    let calcSummary = '';
    let calcTaxYear = String(taxYear || '2026-27').trim();
    let calcAmountPaise = 0;
    let validCalcId = null;

    if (calculationId) {
      if (!mongoose.isValidObjectId(calculationId)) {
        return res.status(400).json({ success: false, message: 'Invalid attached calculation ID.' });
      }
      const ownedCalc = await CalculationHistory.findOne({
        _id: calculationId,
        userId: req.user._id,
      }).lean();
      if (!ownedCalc) {
        return res.status(404).json({
          success: false,
          message: 'Attached calculation was not found in your account.',
        });
      }
      validCalcId = ownedCalc._id;
      calcSummary = ownedCalc.summary || '';
      calcTaxYear = ownedCalc.taxYear || calcTaxYear;
      calcAmountPaise = ownedCalc.netTaxPayablePaise ?? 0;
    }

    const allowedSenderTypes = ['Freelancer', 'Business', 'Individual'];
    const resolvedSenderType = allowedSenderTypes.includes(senderType)
      ? senderType
      : req.user.role === 'business'
      ? 'Business'
      : 'Individual';

    const created = await CaRequest.create({
      senderId: req.user._id,
      senderName: req.user.fullName || req.user.email?.split('@')[0] || 'Taxpayer',
      senderEmail: req.user.email || '',
      senderType: resolvedSenderType,
      caId: targetCa._id,
      caName: targetCa.fullName || targetCa.email?.split('@')[0] || 'Chartered Accountant',
      caEmail: targetCa.email || '',
      calculationId: validCalcId,
      calculationSummary: calcSummary,
      taxYear: calcTaxYear,
      amountPaise: calcAmountPaise,
      message: cleanMsg,
      status: 'pending',
    });

    res.status(201).json({ success: true, request: created });
  } catch (error) {
    next(error);
  }
}

/**
 * Returns only the logged-in sender's own sent requests and CA replies.
 */
export async function listMySentCaRequests(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({ success: true, requests: [] });
    }
    const requests = await CaRequest.find({ senderId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.status(200).json({ success: true, requests });
  } catch (error) {
    next(error);
  }
}

/**
 * Returns only review requests & messages explicitly addressed to THIS logged-in CA.
 */
export async function listCaInboxRequests(req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(200).json({ success: true, requests: [] });
    }
    const requests = await CaRequest.find({ caId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.status(200).json({ success: true, requests });
  } catch (error) {
    next(error);
  }
}

/**
 * Allows ONLY the recipient CA to approve, reject, or reply to a client request.
 */
export async function respondToCaRequest(req, res, next) {
  try {
    const id = req.params.id;
    const { status, reply } = req.body || {};
    const validStatuses = ['replied', 'approved', 'rejected'];

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID.' });
    }
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be replied, approved, or rejected.',
      });
    }
    if (mongoose.connection.readyState !== 1 || !req.user?._id) {
      return res.status(503).json({ success: false, message: 'Database unavailable.' });
    }

    const updated = await CaRequest.findOneAndUpdate(
      { _id: id, caId: req.user._id },
      {
        $set: {
          status,
          caReply: String(reply || '').trim(),
          repliedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Request not found in your CA inbox.' });
    }

    res.status(200).json({ success: true, request: updated });
  } catch (error) {
    next(error);
  }
}
