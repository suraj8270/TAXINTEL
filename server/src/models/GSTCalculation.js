import mongoose from 'mongoose';

const gstCalculationSchema = new mongoose.Schema(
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
      required: true,
      index: true,
    },
    periodLabel: {
      type: String,
      required: true,
    },
    outputTaxPaise: {
      igst: { type: Number, default: 0 },
      cgst: { type: Number, default: 0 },
      sgst: { type: Number, default: 0 },
    },
    eligibleItcPaise: {
      igst: { type: Number, default: 0 },
      cgst: { type: Number, default: 0 },
      sgst: { type: Number, default: 0 },
    },
    blockedItcPaise: { type: Number, default: 0 },
    ineligibleItcPaise: { type: Number, default: 0 },
    itcUtilisedDetails: { type: mongoose.Schema.Types.Mixed, required: true },
    remainingItcPaise: {
      igst: { type: Number, default: 0 },
      cgst: { type: Number, default: 0 },
      sgst: { type: Number, default: 0 },
    },
    netCashPayablePaise: {
      igst: { type: Number, default: 0 },
      cgst: { type: Number, default: 0 },
      sgst: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    reviewStatus: {
      type: String,
      enum: ['draft', 'under_review', 'verified'],
      default: 'draft',
    },
    warnings: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
  },
  { timestamps: true }
);

const GSTCalculation = mongoose.model('GSTCalculation', gstCalculationSchema);
export default GSTCalculation;