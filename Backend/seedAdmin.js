const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
require("dotenv").config();

const User = require("./src/models/user");

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Connected to MongoDB.");

    // 1. Search for existing admins
    const admins = await User.find({ role: "admin" });
    if (admins.length > 0) {
      console.log(`Found ${admins.length} existing admin(s):`);
      for (const admin of admins) {
        console.log(`- Name: ${admin.name}, Email: ${admin.email}, Status: ${admin.status}, Verified: ${admin.isVerified}`);
      }
    } else {
      console.log("No existing admin users found.");
    }

    // 2. Create or Update a default admin
    const defaultEmail = "admin@caresync.com";
    const defaultPassword = "12345678";

    let adminUser = await User.findOne({ email: defaultEmail });
    const hashedPassword = await bcrypt.hash(defaultPassword, 10);

    if (adminUser) {
      console.log(`Admin user ${defaultEmail} already exists. Updating credentials...`);
      adminUser.password = hashedPassword;
      adminUser.role = "admin";
      adminUser.status = "active";
      adminUser.isVerified = true;
      adminUser.emailVerified = true;
      await adminUser.save();
      console.log(`Successfully updated admin user password to: ${defaultPassword}`);
    } else {
      console.log(`Creating default admin user (${defaultEmail})...`);
      adminUser = await User.create({
        name: "Admin User",
        email: defaultEmail,
        password: hashedPassword,
        role: "admin",
        status: "active",
        isVerified: true,
        emailVerified: true,
        gender: "prefer-not-to-say",
        age: 30
      });
      console.log(`Successfully created default admin user:`);
      console.log(`Email: ${defaultEmail}`);
      console.log(`Password: ${defaultPassword}`);
    }

    await mongoose.disconnect();
    console.log("Disconnected from MongoDB.");
  } catch (error) {
    console.error("Error executing script:", error);
    process.exit(1);
  }
};

run();

