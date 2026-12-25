import mongoose from 'mongoose';

const taxCalculationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    taxYear: {
      type: String,
      default: '2026-27',
      required: true,
    },
    configVersion: {
      type: String,
      required: true,
    },
    calculationType: {
      type: String,
      enum: ['salaried', 'freelancer'],
      default: 'salaried',
    },
    inputs: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    grossTotalIncomePaise: { type: Number, required: true },
    newRegimeResult: { type: mongoose.Schema.Types.Mixed, required: true },
    oldRegimeResult: { type: mongoose.Schema.Types.Mixed, required: true },
    recommendedRegime: { type: String, enum: ['new', 'old'], required: true },
    savingsPaise: { type: Number, required: true },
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

const TaxCalculation = mongoose.model('TaxCalculation', taxCalculationSchema);
export default TaxCalculation;