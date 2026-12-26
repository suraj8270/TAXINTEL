import mongoose from 'mongoose';
import User from '../models/User.js';

function getAllowedEmailsSet() {
  const raw = process.env.ALLOWED_USER_EMAILS || '';
  const list = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.length > 0 ? new Set(list.slice(0, 3)) : null;
}

function canAssignCaRole(email, currentRole = 'individual') {
  if (currentRole === 'ca') return true;
  const rawCaEmails = process.env.CA_ALLOWED_EMAILS || '';
  const caAllowed = rawCaEmails
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const userEmail = String(email || '').trim().toLowerCase();
  if (caAllowed.length > 0) return caAllowed.includes(userEmail);
  return process.env.NODE_ENV !== 'production';
}

export async function syncUserProfile(req, res, next) {
  try {
    const decoded = req.firebaseUser || {};
    const email = (decoded.email || req.body?.email || '').trim().toLowerCase();
    const firebaseUid = (decoded.uid || req.body?.uid || '').trim();

    if (!firebaseUid && !email) {
      return res.status(400).json({
        success: false,
        message: 'Unable to identify user from authentication token.',
      });
    }

    const allowedSet = getAllowedEmailsSet();
    if (allowedSet && (!email || !allowedSet.has(email))) {
      return res.status(403).json({
        success: false,
        message: 'Access restricted: this workspace is limited to 3 authorized accounts.',
      });
    }

    const fallbackName =
      decoded.name ||
      req.body?.fullName ||
      (email ? email.split('@')[0].replace(/[._-]+/g, ' ') : 'Taxpayer');

    const requestedRole = req.body?.role || 'individual';
    const validRoles = ['individual', 'business', 'ca'];
    let defaultRole = validRoles.includes(requestedRole) ? requestedRole : 'individual';
    // Prevent privilege escalation to CA workspace during initial /auth/sync
    if (defaultRole === 'ca' && !canAssignCaRole(email, 'individual')) {
      defaultRole = 'individual';
    }

    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({
        success: true,
        offlineMode: true,
        user: {
          _id: firebaseUid || `local-${email}`,
          firebaseUid: firebaseUid || `local-${email}`,
          email: email || 'user@taxintel.local',
          fullName: fallbackName,
          role: defaultRole,
        },
      });
    }

    let existing = null;
    if (firebaseUid) {
      existing = await User.findOne({ firebaseUid });
    }
    if (!existing && email) {
      existing = await User.findOne({
        email: { $regex: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      });
    }

    if (existing) {
      const updateFields = {};
      if (firebaseUid && existing.firebaseUid !== firebaseUid) {
        updateFields.firebaseUid = firebaseUid;
      }
      if (email && existing.email !== email) {
        updateFields.email = email;
      }
      if (decoded.name && !existing.fullName) {
        updateFields.fullName = decoded.name;
      }

      const updatedUser =
        Object.keys(updateFields).length > 0
          ? await User.findByIdAndUpdate(existing._id, { $set: updateFields }, { new: true })
          : existing;

      return res.status(200).json({ success: true, user: updatedUser });
    }

    if (allowedSet) {
      const currentCount = await User.countDocuments();
      if (currentCount >= 3) {
        return res.status(403).json({
          success: false,
          message: 'Maximum limit of 3 registered users reached.',
        });
      }
    }

    const filter = firebaseUid ? { firebaseUid } : { email };
    const docToInsert = {
      firebaseUid: firebaseUid || `local-${Date.now()}`,
      email: email || `${firebaseUid}@taxintel.local`,
      fullName: fallbackName,
      role: defaultRole,
    };

    const user = await User.findOneAndUpdate(
      filter,
      { $setOnInsert: docToInsert },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(200).json({ success: true, user });
  } catch (error) {
    if (error?.code === 11000) {
      try {
        const uid = (req.firebaseUser?.uid || req.body?.uid || '').trim();
        const found = uid ? await User.findOne({ firebaseUid: uid }) : null;
        if (found) {
          return res.status(200).json({ success: true, user: found });
        }
      } catch {
        // fall through to global error handler
      }
    }
    next(error);
  }
}

export async function getCurrentUser(req, res, next) {
  try {
    res.status(200).json({ success: true, user: req.user });
  } catch (error) {
    next(error);
  }
}

export async function updateUserRole(req, res, next) {
  try {
    const { role } = req.body || {};
    const allowedRoles = ['individual', 'business', 'ca'];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Choose individual, business, or ca.',
      });
    }

    if (role === 'ca' && !canAssignCaRole(req.user?.email, req.user?.role)) {
      const hasAllowlist = Boolean((process.env.CA_ALLOWED_EMAILS || '').trim());
      return res.status(403).json({
        success: false,
        message: hasAllowlist
          ? 'CA workspace access is restricted to authorized Chartered Accountant emails.'
          : 'CA role self-assignment is disabled in production. Configure CA_ALLOWED_EMAILS.',
      });
    }

    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({
        success: true,
        offlineMode: true,
        user: {
          ...(req.user?.toObject ? req.user.toObject() : req.user),
          role,
        },
      });
    }

    req.user.role = role;
    await req.user.save();

    res.status(200).json({ success: true, user: req.user });
  } catch (error) {
    next(error);
  }
}