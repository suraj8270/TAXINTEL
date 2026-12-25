import mongoose from 'mongoose';

const individualProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    employmentCategory: {
      type: String,
      enum: ['salaried', 'freelancer', 'self_employed'],
      default: 'salaried',
    },
    residentialStatus: {
      type: String,
      enum: ['resident', 'rnor', 'non_resident'],
      default: 'resident',
    },
    defaultTaxYear: {
      type: String,
      default: '2026-27',
    },
    cityTier: {
      type: String,
      enum: ['metro', 'non_metro'],
      default: 'metro',
    },
  },
  { timestamps: true }
);

const IndividualProfile = mongoose.model('IndividualProfile', individualProfileSchema);
export default IndividualProfile;