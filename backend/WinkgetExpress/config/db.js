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
		process.exit(1);
	}
}
module.exports = { connectDB };


