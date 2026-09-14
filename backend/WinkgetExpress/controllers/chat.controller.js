/**
 * Chat controller — real-time user <-> captain messaging scoped to a ride.
 *
 * Persistence: messages are saved (ChatMessage) so history survives restarts.
 * Delivery: emitted over the EXISTING socket infrastructure:
 *   - user side: root namespace `ride:${rideId}` room (user subscribes via user:subscribe-ride)
 *   - captain side: captain namespace `captain_${captainId}` room
 *
 * Authorization: a participant may only read/message on a trip they belong to
 * (captainRef / userRef). Identity comes from authenticated context, never body.
 */
const ChatMessage = require('../models/ChatMessage');
const { getIO } = require('../utils/socket');
const Transport = require('../models/Transport');
const Parcel = require('../models/Parcel');
const PackersMove = require('../models/PackersMove');

function isValidId(id) {
  return typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);
}

async function findTripAny(id) {
  if (!isValidId(id)) return null;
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

/**
 * The chat routes are mounted twice (user-auth `/api/chat` and captain-auth
 * `/api/v1/captain/trips/chat`). Work out who is calling and whether they are
 * a participant of the trip (owner or assigned captain).
 */
async function authorizeParticipant(req, id) {
  const found = await findTripAny(id);
  if (!found) {
    return { ok: false, status: 404, message: 'Trip not found' };
  }
  const userId = req.user && (req.user.id || req.user._id);
  const captainId = req.captain && req.captain._id;
  if (userId) {
    const owner = found.doc.userRef || found.doc.userId;
    if (owner && String(owner) === String(userId)) return { ok: true, found };
  }
  if (captainId && found.doc.captainRef && String(found.doc.captainRef) === String(captainId)) {
    return { ok: true, found };
  }
  return { ok: false, status: 403, message: 'Not authorized for this trip' };
}

async function deliverAndPersist(found, tripId, senderId, senderModel, text) {
  const msg = await ChatMessage.create({
    rideId: tripId,
    tripType: found.type,
    senderId,
    senderModel,
    text,
  });

  const captainId = found.doc && found.doc.captainRef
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
      } catch (e) {
        // Namespace should exist from boot — if delivery ever breaks here,
        // captains silently lose realtime messages; leave a trace.
        console.error('[Chat] captain-namespace emit failed:', e.message);
      }
    }
  }

  return payload;
}

// GET history for a ride. Participant-only (ride owner or assigned captain).
exports.getHistory = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid ride id' });
    }
    const auth = await authorizeParticipant(req, id);
    if (!auth.ok) {
      return res.status(auth.status).json({ success: false, message: auth.message });
    }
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
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid ride id' });
    }
    const captain = req.captain;
    const { text } = req.body || {};
    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, message: 'Message text is required' });
    }
    const found = await findTripAny(id);
    if (!found) return res.status(404).json({ success: false, message: 'Trip not found' });
    if (!found.doc.captainRef || String(found.doc.captainRef) !== String(captain._id)) {
      return res.status(403).json({ success: false, message: 'Not authorized for this trip' });
    }
    const payload = await deliverAndPersist(found, id, captain._id, 'Captain', text.trim().slice(0, 1000));
    return res.json({ success: true, message: payload });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
};

// User sends a message.
exports.userSendMessage = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid ride id' });
    }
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
    const payload = await deliverAndPersist(found, id, userId, 'User', text.trim().slice(0, 1000));
    return res.json({ success: true, message: payload });
  } catch (e) {
    return res.status(500).json({ success: false, message: e.message });
  }
};
