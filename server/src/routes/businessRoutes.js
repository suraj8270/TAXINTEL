import { Router } from 'express';
import { verifyFirebaseToken, requireRegisteredUser } from '../middleware/authMiddleware.js';
import {
  getBusinessDashboard,
  getBusinessProfile,
  updateBusinessProfile,
  listSalesInvoices,
  createSalesInvoice,
  deleteSalesInvoice,
  listPurchaseInvoices,
  createPurchaseInvoice,
  deletePurchaseInvoice,
  calculateItcOffsetLedger,
  computeAndSaveBusinessIncomeTax,
} from '../controllers/businessController.js';

const router = Router();

router.use(verifyFirebaseToken, requireRegisteredUser);

router.get('/dashboard', getBusinessDashboard);
router.get('/profile', getBusinessProfile);
router.put('/profile', updateBusinessProfile);
router.get('/sales-invoices', listSalesInvoices);
router.post('/sales-invoices', createSalesInvoice);
router.delete('/sales-invoices/:id', deleteSalesInvoice);
router.get('/purchase-invoices', listPurchaseInvoices);
router.post('/purchase-invoices', createPurchaseInvoice);
router.delete('/purchase-invoices/:id', deletePurchaseInvoice);
router.post('/itc-offset/calculate', calculateItcOffsetLedger);
router.post('/income-tax/calculate', computeAndSaveBusinessIncomeTax);

export default router;