const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config()

async function connectDB() {
	if (!process.env.MONGO_URI) {
		throw new Error('MONGO_URI environment variable is required');
	}
	const uri = process.env.MONGO_URI;
	try {
		await mongoose.connect(uri, { dbName: 'winkget' });
		console.log('MongoDB connected');
	} catch (err) {
		console.error('MongoDB connection error', err);
		// Rethrow so the boot chain in server.js logs a FATAL with remediation
		// steps and exits — instead of an opaque per-request 500 fog.
		throw err;
	}
}
module.exports = { connectDB };


