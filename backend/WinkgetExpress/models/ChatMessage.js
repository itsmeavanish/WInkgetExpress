const mongoose = require('mongoose');

/**
 * ChatMessage — a single chat message between a user and a captain, scoped to
 * a ride (trip). Messages are persisted so history survives app restarts.
 *
 * rideId references the trip _id across Transport/Parcel/PackersMove (not a
 * strict ref because the trip lives in one of three collections).
 */
const chatSchema = new mongoose.Schema(
  {
    rideId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    tripType: {
      type: String,
      enum: ['transport', 'parcel', 'packers'],
      required: true,
    },
    senderId: { type: mongoose.Schema.Types.ObjectId, required: true },
    senderModel: { type: String, enum: ['User', 'Captain'], required: true },
    text: { type: String, required: true, maxlength: 1000, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Sortable by conversation order + efficient history lookup.
chatSchema.index({ rideId: 1, createdAt: 1 });

module.exports = mongoose.model('ChatMessage', chatSchema);
