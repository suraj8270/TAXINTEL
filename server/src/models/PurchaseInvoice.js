import mongoose from 'mongoose';

const purchaseInvoiceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessProfile',
      default: null,
    },
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
    },
    invoiceDate: {
      type: String,
      trim: true,
      default: '',
    },
    supplierName: {
      type: String,
      required: true,
      trim: true,
    },
    supplierGstin: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    financialYear: {
      type: String,
      trim: true,
      default: '2026-27',
    },
    taxPeriod: {
      type: String,
      trim: true,
      default: '2026-27',
    },
    hsnSac: {
      type: String,
      trim: true,
      default: '',
    },
    supplierStateCode: {
      type: String,
      trim: true,
      default: '29',
    },
    placeOfSupplyStateCode: {
      type: String,
      trim: true,
      default: '29',
    },
    isSezSupply: {
      type: Boolean,
      default: false,
    },
    isReverseCharge: {
      type: Boolean,
      default: false,
    },
    supplyType: {
      type: String,
      enum: ['intra_state', 'intra_ut', 'inter_state', 'INTRA_STATE', 'INTER_STATE'],
      default: 'intra_state',
    },
    localTaxLabel: {
      type: String,
      enum: ['SGST', 'UTGST'],
      default: 'SGST',
    },
    expenseCategory: {
      type: String,
      trim: true,
      default: 'general_business',
    },
    itcStatus: {
      type: String,
      enum: ['eligible', 'blocked_17_5', 'ineligible', 'ELIGIBLE', 'BLOCKED_17_5', 'INELIGIBLE'],
      default: 'eligible',
    },
    blockedReason: {
      type: String,
      trim: true,
      default: '',
    },
    gstRate: {
      type: Number,
      default: 18,
    },
    taxableValuePaise: {
      type: Number,
      required: true,
      default: 0,
    },
    cgstPaise: {
      type: Number,
      default: 0,
    },
    sgstPaise: {
      type: Number,
      default: 0,
    },
    igstPaise: {
      type: Number,
      default: 0,
    },
    totalGstPaise: {
      type: Number,
      default: 0,
    },
    totalInvoiceValuePaise: {
      type: Number,
      default: 0,
    },
    sourceType: {
      type: String,
      enum: ['manual', 'pdf_upload', 'excel_import'],
      default: 'manual',
    },
    verificationStatus: {
      type: String,
      enum: ['verified', 'warning', 'error'],
      default: 'verified',
    },
    verificationNotes: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

purchaseInvoiceSchema.index(
  { userId: 1, taxPeriod: 1, invoiceNumber: 1 },
  { unique: true, name: 'unique_purchase_invoice_per_period' }
);

export default mongoose.model('PurchaseInvoice', purchaseInvoiceSchema);
