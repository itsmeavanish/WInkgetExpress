const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
	{
		name: { type: String, required: true, trim: true },
		email: { type: String, required: true, unique: true, lowercase: true, trim: true },
		password: { type: String, required: true },
		phone: { type: String, trim: true },
		address: { type: String, trim: true },
		profileImage: { type: String },
		role: { type: String, enum: ['user'], default: 'user', required: true },
		lastLogin: { type: Date },
		loginCount: { type: Number, default: 0 },
		preferences: {
			type: Map,
			of: mongoose.Schema.Types.Mixed,
			default: {}
		},
	},
	{ timestamps: true }
);

module.exports = mongoose.model('User', userSchema);