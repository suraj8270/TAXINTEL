import { Router } from 'express';
import { verifyFirebaseToken, requireRegisteredUser } from '../middleware/authMiddleware.js';
import {
  getIndividualDashboard,
  computeAndSaveIncomeTax,
  computeAndSaveFreelancerTax,
  computeAndSaveAdvanceTax,
} from '../controllers/individualController.js';

const router = Router();

router.use(verifyFirebaseToken, requireRegisteredUser);

router.get('/dashboard', getIndividualDashboard);
router.post('/calculate', computeAndSaveIncomeTax);
router.post('/freelancer/calculate', computeAndSaveFreelancerTax);
router.post('/advance-tax/calculate', computeAndSaveAdvanceTax);

export default router;