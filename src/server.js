const mongoose = require('mongoose');
const app = require('./app');
require('dotenv').config();

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/planit';
const USE_IN_MEMORY_DB = process.env.USE_IN_MEMORY_DB === 'true';
const SEED_DB = process.env.SEED_DB === 'true';

const startServer = async () => {
  try {
    let mongoUri = MONGO_URI;

    if (USE_IN_MEMORY_DB) {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const memoryServer = await MongoMemoryServer.create();
      mongoUri = memoryServer.getUri('planit');
    }

    await mongoose.connect(mongoUri);
    // Log connection without exposing credentials
    const logUri = mongoUri.includes('@') 
      ? mongoUri.replace(/:([^:@]+)@/, ':***@') 
      : mongoUri;
    console.log(`✅  MongoDB connected: ${logUri}`);

    if (USE_IN_MEMORY_DB || SEED_DB) {
      const seed = require('./seed/seed');
      await seed();
      console.log('🌱  Seed data loaded');
    }

    app.listen(PORT, () => {
      console.log(`🚀  PlanIt API running on http://localhost:${PORT}`);
      console.log(`📋  Environment: ${process.env.NODE_ENV || 'development'}`);
      if (USE_IN_MEMORY_DB) {
        console.log('🧪  In-memory database enabled');
      }
    });
  } catch (err) {
    console.error('❌  MongoDB connection failed:', err.message);
    process.exit(1);
  }
};

startServer();

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err.message);
  process.exit(1);
});
