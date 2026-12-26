import mongoose from 'mongoose';

const calculationHistorySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    workspaceRole: {
      type: String,
      enum: ['individual', 'business', 'ca'],
      default: 'individual',
      index: true,
    },
    engineType: {
      type: String,
      enum: ['income_tax', 'freelancer_44ada', 'business_44ad', 'advance_tax', 'gst_itc'],
      required: true,
    },
    taxYear: { type: String, default: '2026-27', index: true },
    summary: { type: String, default: '' },
    grossIncomePaise: { type: Number, default: 0 },
    netTaxPayablePaise: { type: Number, default: 0 },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    resultSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    submittedForReview: {
      type: Boolean,
      default: false,
      index: true,
    },
    reviewStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    reviewRemarks: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('CalculationHistory', calculationHistorySchema);