import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../models/User.js';

const AUTHORIZED_THREE_USERS = [
  {
    firebaseUid: 'seed-uid-individual',
    email: 'individual@taxintel.local',
    fullName: 'Individual Taxpayer',
    role: 'individual',
  },
  {
    firebaseUid: 'seed-uid-business',
    email: 'business@taxintel.local',
    fullName: 'Business Owner',
    role: 'business',
  },
  {
    firebaseUid: 'seed-uid-ca',
    email: 'ca@taxintel.local',
    fullName: 'Chartered Accountant',
    role: 'ca',
  },
];

async function runSeed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is missing in server/.env');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB Atlas for 3-user seed.');

  const allowedEmails = AUTHORIZED_THREE_USERS.map((u) => u.email);

  // Remove any extra users outside the 3 authorized accounts
  const deleted = await User.deleteMany({ email: { $nin: allowedEmails } });
  if (deleted.deletedCount > 0) {
    console.log(`Removed ${deleted.deletedCount} non-authorized user record(s).`);
  }

  for (const entry of AUTHORIZED_THREE_USERS) {
    await User.findOneAndUpdate(
      { email: entry.email },
      { $set: entry },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }

  const count = await User.countDocuments();
  console.log(`Seed complete. Total users in collection: ${count}`);

  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});