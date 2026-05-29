const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config()

async function connectDB() {
	const uri = process.env.MONGO_URI || "mongodb+srv://avanishupadhyay633:2jqrvQmQwiOgLslp@cluster0.c80t1.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0"
	try {
		await mongoose.connect(uri, { dbName: 'winkget' });
		console.log('MongoDB connected');
	} catch (err) {
		console.error('MongoDB connection error', err);
		process.exit(1);
	}
}
module.exports = { connectDB };


