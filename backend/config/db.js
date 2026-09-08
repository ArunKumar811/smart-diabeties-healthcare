// backend/config/db.js
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const mongoUri =
      process.env.MONGO_URI ||
      process.env.MONGODB_URI ||
      'mongodb://127.0.0.1:27017/smart_healthcare';

    // Fail fast when MongoDB is unreachable to avoid query buffering timeouts.
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000
    });

    console.log('MongoDB Connected Successfully: ' + conn.connection.host);
  } catch (error) {
    console.error('MongoDB connection error: ' + error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
