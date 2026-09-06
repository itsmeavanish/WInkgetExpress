/**
 * Chat controller — real-time user <-> captain messaging scoped to a ride.
 *
 * Persistence: messages are saved (ChatMessage) so history survives restarts.
 * Delivery: emitted over the EXISTING socket infrastructure:
 *   - user side: root namespace `ride:${rideId}` room (user subscribes via user:subscribe-ride)
 *   - captain side: captain namespace `captain_${captainId}` room
 *
 * Authorization: a participant may only message on a trip they belong to
 * (captainRef / userRef). Identity comes from authenticated context, never body.
 */
const ChatMessage = require('../models/ChatMessage');
const { getIO } = require('../utils/socket');
const Transport = require('../models/Transport');
const Parcel = require('../models/Parcel');
const PackersMove = require('../models/PackersMove');

async function findTripAny(id) {
  const [t, p, k] = await Promise.all([
    Transport.findById(id).lean(),
    Parcel.findById(id).lean(),
    PackersMove.findById(id).lean(),
  ]);
  if (t) return { doc: t, type: 'transport' };
  if (p) return { doc: p, type: 'parcel' };
  if (k) return { doc: k, type: 'packers' };
  return null;
}

async function deliverAndPersist(tripId, tripType, senderId, senderModel, text) {
  const msg = await ChatMessage.create({
    rideId: tripId,
    tripType,
    senderId,
    senderModel,
    text,
  });

  const found = await findTripAny(tripId);
  const captainId = found && found.doc && found.doc.captainRef
    ? String(found.doc.captainRef)
    : null;

  const payload = {
    _id: String(msg._id),
    rideId: String(tripId),
    senderId: String(senderId),
    senderModel,
    text: msg.text,
    createdAt: msg.createdAt,
  };

  const io = getIO();
  if (io) {
    // User is on the root namespace, joined to ride:${rideId}.
    io.to(`ride:${tripId}`).emit('chat:message', payload);
    // Captain is on the /captain namespace, joined to captain_${captainId}.
    if (captainId) {
      try {
        io.of('/captain').to(`captain_${captainId}`).emit('chat:message', payload);
      } catch {
        // namespace may not be initialized yet — ignore
      }
    }
  }

  return payload;
}

// GET history for a ride. Works for captain + user (auth applied at the route).
exports.getHistory = async (req, res) => {
  try {
    const { id } = req.params;
    const limit = Math.min(parseInt(req.query.limit, 10) || 100, 200);
    const messages = await ChatMessage.find({ rideId: id })
      .sort({ createdAt: 1 })
      .limit(limit)
      .lean();
    const out = messages.map((m) => ({
      _id: String(m._id),
      rideId: String(m.rideId),
      senderId: String(m.senderId),
      senderModel: m.senderModel,
      text: m.text,
      createdAt: m.createdAt,
    }));
    return res.json({ success: true, messages: out });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
};

// Captain sends a message.
exports.captainSendMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const captain = req.captain;
    const { text } = req.body || {};
    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, message: 'Message text is required' });
    }
    const found = await findTripAny(id);
    if (!found) return res.status(404).json({ success: false, message: 'Trip not found' });
    if (String(found.doc.captainRef) !== String(captain._id)) {
      return res.status(403).json({ success: false, message: 'Not authorized for this trip' });
    }
    const payload = await deliverAndPersist(id, found.type, captain._id, 'Captain', text.trim().slice(0, 1000));
    return res.json({ success: true, message: payload });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
};

// User sends a message.
exports.userSendMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user && (req.user.id || req.user._id);
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
    const { text } = req.body || {};
    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, message: 'Message text is required' });
    }
    const found = await findTripAny(id);
    if (!found) return res.status(404).json({ success: false, message: 'Trip not found' });
    const owner = found.doc.userRef || found.doc.userId;
    if (!owner || String(owner) !== String(userId)) {
      return res.status(403).json({ success: false, message: 'Not authorized for this trip' });
    }
    const payload = await deliverAndPersist(id, found.type, userId, 'User', text.trim().slice(0, 1000));
    return res.json({ success: true, message: payload });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
};
