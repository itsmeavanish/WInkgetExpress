const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
	{
		name: { type: String, required: true, trim: true },
		email: { type: String, required: true, unique: true, lowercase: true, index: true, trim: true },
		phone: { type: String, trim: true },
		passwordHash: { type: String, required: true },
		role: { type: String, enum: ['admin', 'user'], required: true, default: 'user' },
		approved: { type: Boolean, default: true },
		lastLogin: { type: Date },
		profileImage: { type: String, trim: true }, // Profile image URL
		address: { type: String, trim: true },
		bills: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Bill' }], // Reference to bills
		preferences: {
			type: Map,
			of: mongoose.Schema.Types.Mixed,
			default: {}
		},
	},
	{ timestamps: true }
);

module.exports = mongoose.model('User', userSchema);