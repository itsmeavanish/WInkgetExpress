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
		address: {
			street: { type: String, trim: true },
			city: { type: String, trim: true },
			state: { type: String, trim: true },
			zipCode: { type: String, trim: true },
			country: { type: String, trim: true, default: 'India' },
		},
		bills: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Bill' }], // Reference to bills
	},
	{ timestamps: true }
);

module.exports = mongoose.model('User', userSchema);