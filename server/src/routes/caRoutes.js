import { Router } from 'express';
import { verifyFirebaseToken, requireRegisteredUser } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';
import {
  getCaReviewQueue,
  submitCaReviewDecision,
  submitCalculationForReview,
  listCalculationHistory,
  getAuditReportSummary,
} from '../controllers/caController.js';

const router = Router();

router.use(verifyFirebaseToken, requireRegisteredUser);

router.get('/ca/queue', authorizeRoles('ca'), getCaReviewQueue);
router.post('/ca/review', authorizeRoles('ca'), submitCaReviewDecision);
router.get('/history', listCalculationHistory);
router.post('/history/:id/submit-review', submitCalculationForReview);
router.get('/reports/summary', getAuditReportSummary);

export default router;