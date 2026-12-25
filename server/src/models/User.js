import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    firebaseUid: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ['individual', 'business', 'ca'],
      default: 'individual',
    },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);