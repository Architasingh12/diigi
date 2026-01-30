const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/authMiddleware');
const { getParticipants, createParticipant, deleteParticipant, updateParticipant } = require('../controllers/participantController');

router.get('/', authMiddleware, getParticipants);
router.post('/', authMiddleware, createParticipant);
router.delete('/:id', authMiddleware, deleteParticipant);
router.put('/:id', authMiddleware, updateParticipant);

module.exports = router;
