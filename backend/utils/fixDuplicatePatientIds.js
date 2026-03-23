const mongoose = require('mongoose');
const Patient = require('../models/Patient');
const User = require('../models/User');

/**
 * Fix duplicate patientIds by reassigning them sequentially
 * Run this script once to clean up the database:
 * node backend/utils/fixDuplicatePatientIds.js
 */

const fixDuplicatePatientIds = async () => {
  try {
    console.log('🔧 Starting patientId fix...');

    // Connect to database
    if (!mongoose.connection.readyState) {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/smart_healthcare', {
        useNewUrlParser: true,
        useUnifiedTopology: true
      });
      console.log('✅ Connected to MongoDB');
    }

    // Get all patients sorted by creation date
    const patients = await Patient.find()
      .sort({ createdAt: 1 })
      .lean();

    console.log(`📊 Found ${patients.length} patients`);

    if (patients.length === 0) {
      console.log('ℹ️  No patients to fix');
      return;
    }

    // Check for duplicates
    const patientIds = patients.map(p => p.patientId);
    const duplicates = patientIds.filter((id, index) => patientIds.indexOf(id) !== index);

    if (duplicates.length === 0) {
      console.log('✅ No duplicate patientIds found');
      return;
    }

    console.log(`⚠️  Found ${duplicates.length} duplicate patientIds: ${[...new Set(duplicates)].join(', ')}`);

    // Reassign all patientIds sequentially
    console.log('\n🔄 Reassigning patientIds...');

    for (let i = 0; i < patients.length; i++) {
      const newPatientId = `PAT${String(i + 1).padStart(6, '0')}`;
      const oldPatientId = patients[i].patientId;

      await Patient.updateOne(
        { _id: patients[i]._id },
        { patientId: newPatientId }
      );

      console.log(`✏️  ${i + 1}/${patients.length} - Updated ${oldPatientId} → ${newPatientId}`);
    }

    console.log('\n✅ All patientIds have been fixed!');

    // Verify no duplicates remain
    const allPatients = await Patient.find().select('patientId');
    const allIds = allPatients.map(p => p.patientId);
    const uniqueIds = new Set(allIds);

    if (uniqueIds.size === allIds.length) {
      console.log('✅ Verification passed - all patientIds are unique');
    } else {
      console.log(`❌ Verification failed - ${allIds.length - uniqueIds.size} duplicates remain`);
    }

  } catch (error) {
    console.error('❌ Error fixing patientIds:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
    process.exit(0);
  }
};

// Run if this file is executed directly
if (require.main === module) {
  fixDuplicatePatientIds();
}

module.exports = fixDuplicatePatientIds;
