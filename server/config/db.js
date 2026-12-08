import mongoose from 'mongoose';

let connectionMode = 'memory';
let connectionError = null;

/**
 * Connects to MongoDB if available; otherwise falls back to in-memory storage
 * so the application remains usable locally without a running mongod service.
 */
export async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/mern_weather';

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3500,
    });
    connectionMode = 'mongodb';
    connectionError = null;
    console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
  } catch (err) {
    connectionMode = 'memory';
    connectionError = err.message;
    console.warn(
      `MongoDB unavailable (${err.message}). Running with in-memory fallback store. Set MONGO_URI for persistent MongoDB storage.`
    );
  }
}

mongoose.connection.on('disconnected', () => {
  if (connectionMode === 'mongodb') {
    connectionMode = 'memory';
  }
});

mongoose.connection.on('connected', () => {
  connectionMode = 'mongodb';
  connectionError = null;
});

export function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

export function getDbStatus() {
  return {
    mode: isMongoConnected() ? 'mongodb' : 'memory',
    connected: isMongoConnected(),
    host: isMongoConnected() ? mongoose.connection.host : null,
    database: isMongoConnected() ? mongoose.connection.name : null,
    message: isMongoConnected()
      ? 'Connected to MongoDB'
      : connectionError || 'Using in-memory fallback (start MongoDB or set MONGO_URI)',
  };
}
