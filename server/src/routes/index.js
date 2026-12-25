import { Router } from 'express';
import mongoose from 'mongoose';
import { verifyFirebaseToken, requireRegisteredUser } from '../middleware/authMiddleware.js';
import { syncUserProfile, getCurrentUser, updateUserRole } from '../controllers/authController.js';
import {
  publicCalculateIncomeTax,
  publicCalculateFreelancer,
  publicCalculateBusinessTax,
  publicCalculateGst,
  publicCalculateItcOffset,
  publicCalculateAdvanceTax,
} from '../controllers/publicController.js';
import individualRoutes from './individualRoutes.js';
import businessRoutes from './businessRoutes.js';
import caRoutes from './caRoutes.js';

const router = Router();

// Health check
router.get('/health', (req, res) => {
  const dbStateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  res.status(200).json({
    success: true,
    service: 'taxintel-api',
    database: dbStateMap[mongoose.connection.readyState] || 'unknown',
    timestamp: new Date().toISOString(),
  });
});

// Auth & Role sync routes
router.post('/auth/sync', verifyFirebaseToken, syncUserProfile);
router.get('/auth/me', verifyFirebaseToken, requireRegisteredUser, getCurrentUser);
router.put('/auth/role', verifyFirebaseToken, requireRegisteredUser, updateUserRole);

// Guest / Public calculation routes
router.post('/public/calculate/income-tax', publicCalculateIncomeTax);
router.post('/public/calculate/freelancer', publicCalculateFreelancer);
router.post('/public/calculate/business-tax', publicCalculateBusinessTax);
router.post('/public/calculate/gst', publicCalculateGst);
router.post('/public/calculate/itc-offset', publicCalculateItcOffset);
router.post('/public/calculate/advance-tax', publicCalculateAdvanceTax);

// Domain workspaces & shared CA/History/Reports routes
router.use('/individual', individualRoutes);
router.use('/business', businessRoutes);
router.use('/', caRoutes);

export default router;