// backend/scripts/fix-momo-numbers.js
import mongoose from "mongoose";
import User from "../models/User.js";
import dotenv from "dotenv";
dotenv.config();

function normalizeGhMomo(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("233") && digits.length === 12) return "0" + digits.slice(3);
  if (digits.startsWith("0") && digits.length === 10) return digits;
  if (digits.length === 9) return "0" + digits;
  return digits;
}

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const users = await User.find({
    momoNumber: { $regex: /^233/ },
  });

  for (const user of users) {
    const fixed = normalizeGhMomo(user.momoNumber);
    if (fixed !== user.momoNumber) {
      console.log(`Fixing ${user.email}: ${user.momoNumber} → ${fixed}`);
      user.momoNumber = fixed;
      // Force re-approval because the number changed
      user.payoutApproved = false;
      user.paystackAccountVerified = false;
      await user.save();
    }
  }

  console.log("Done.");
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});