const express = require('express');
const router = express.Router();

const authMiddleware = require('../middlewares/authMiddleware');

const {
  saveResults,
  getParticipantResults,
  getDetailedResult,
  getAllResults,
  startSession,
  checkAssessmentStatus   // 👈 1️⃣ ADD THIS
} = require('../controllers/assessmentController');

/* ===================== NEW ROUTE ===================== */
// 👇 participant login ke baad check karega
router.get('/status', authMiddleware, checkAssessmentStatus);

/* ===================== EXISTING ROUTES ===================== */
router.get('/', authMiddleware, getAllResults);
router.post('/save', authMiddleware, saveResults);
router.post('/session/start', authMiddleware, startSession);
router.get('/participant/:participantId', authMiddleware, getParticipantResults);
router.get('/:assessmentId', authMiddleware, getDetailedResult);

module.exports = router;
