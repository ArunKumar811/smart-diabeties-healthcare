// backend/config/db.js
const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        // Attempt to connect
        const conn = await mongoose.connect(process.env.MONGO_URI);
        
        console.log(`✅ MongoDB Connected Successfully: ${conn.connection.host}`);
    } catch (error) {
        console.error(`❌ Error: ${error.message}`);
        process.exit(1); // Stop the app if DB fails
    }
};

module.exports = connectDB;