const express = require('express');
const auth = require('../middleware/authMiddleware');
const chatController = require('../controllers/chat.controller');

const router = express.Router();

// All user chat routes require a valid user JWT.
router.use(auth);

// GET  /api/chat/:id  -> message history for a ride
router.get('/:id', chatController.getHistory);

// POST /api/chat/:id  -> user sends a message { text }
router.post('/:id', chatController.userSendMessage);

module.exports = router;
