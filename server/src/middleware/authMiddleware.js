import mongoose from 'mongoose';
import { getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import User from '../models/User.js';

function getAllowedEmailsSet() {
  const raw = process.env.ALLOWED_USER_EMAILS || '';
  const list = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.length > 0 ? new Set(list.slice(0, 3)) : null;
}

function decodeJwtPayloadUnsafe(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const json = Buffer.from(parts[1], 'base64url').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export async function verifyFirebaseToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Missing authentication token.',
      });
    }

    if (getApps().length > 0) {
      try {
        req.firebaseUser = await getAuth().verifyIdToken(token);
        return next();
      } catch {
        return res.status(401).json({
          success: false,
          message: 'Invalid or expired authentication token.',
        });
      }
    }

    if (process.env.NODE_ENV === 'production') {
      return res.status(503).json({
        success: false,
        message: 'Authentication verifier is not configured on the server.',
      });
    }

    const payload = decodeJwtPayloadUnsafe(token);
    if (!payload || (!payload.sub && !payload.user_id && !payload.email)) {
      return res.status(401).json({
        success: false,
        message: 'Unable to parse authentication token.',
      });
    }

    req.firebaseUser = {
      uid: payload.user_id || payload.sub,
      email: payload.email,
      name: payload.name,
    };
    next();
  } catch (error) {
    next(error);
  }
}

export async function requireRegisteredUser(req, res, next) {
  try {
    const decoded = req.firebaseUser || {};
    const email = (decoded.email || '').trim().toLowerCase();

    const allowedSet = getAllowedEmailsSet();
    if (allowedSet && (!email || !allowedSet.has(email))) {
      return res.status(403).json({
        success: false,
        message: 'Access restricted: user not in the 3 authorized accounts.',
      });
    }

    if (mongoose.connection.readyState !== 1) {
      req.user = {
        _id: decoded.uid || 'local-session',
        firebaseUid: decoded.uid || 'local-session',
        email: email || 'user@taxintel.local',
        fullName: decoded.name || 'Taxpayer',
        role: 'individual',
      };
      return next();
    }

    let user = null;

    if (decoded.uid) {
      user = await User.findOne({ firebaseUid: decoded.uid });
    }
    if (!user && email) {
      user = await User.findOne({ email });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User profile not synced yet.',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}