import mongoose from 'mongoose';

const businessProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    legalName: { type: String, required: true, trim: true },
    tradeName: { type: String, trim: true, default: '' },
    gstin: { type: String, uppercase: true, trim: true, default: '' },
    pan: { type: String, uppercase: true, trim: true, default: '' },
    stateCode: { type: String, trim: true, default: '29' },
    entityType: {
      type: String,
      enum: ['proprietorship', 'partnership', 'pvt_ltd', 'llp'],
      default: 'proprietorship',
    },
    turnoverCategory: {
      type: String,
      enum: ['msme_44ad', 'regular_books'],
      default: 'msme_44ad',
    },
    registrationType: {
      type: String,
      enum: ['regular', 'composition', 'unregistered'],
      default: 'regular',
    },
  },
  { timestamps: true }
);

export default mongoose.model('BusinessProfile', businessProfileSchema);
