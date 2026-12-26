import mongoose from 'mongoose';

const caRequestSchema = new mongoose.Schema(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    senderName: { type: String, required: true, trim: true },
    senderEmail: { type: String, required: true, trim: true, lowercase: true },
    senderType: {
      type: String,
      enum: ['Freelancer', 'Business', 'Individual'],
      default: 'Individual',
    },
    caId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    caName: { type: String, required: true, trim: true },
    caEmail: { type: String, required: true, trim: true, lowercase: true },
    calculationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CalculationHistory',
      default: null,
    },
    calculationSummary: { type: String, default: '', trim: true },
    taxYear: { type: String, default: '2026-27', trim: true },
    amountPaise: { type: Number, default: 0 },
    message: { type: String, required: true, trim: true, maxlength: 1500 },
    status: {
      type: String,
      enum: ['pending', 'replied', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    caReply: { type: String, default: '', trim: true, maxlength: 1500 },
    repliedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.model('CaRequest', caRequestSchema);
