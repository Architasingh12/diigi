const Assessment = require('../models/Assessment');
const Competency = require('../models/Competency');

/* ===================== CHECK ASSESSMENT STATUS ===================== */
const checkAssessmentStatus = async (req, res) => {
    try {
        const participant_id = req.user?.id;

        if (!participant_id) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        const existing = await Assessment.findByParticipantId(participant_id);

        if (existing && existing.length > 0) {
            return res.json({
                completed: true,
                message: 'You have already completed this assessment. Multiple attempts are not allowed.'
            });
        }

        res.json({ completed: false });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/* ===================== START SESSION ===================== */
const startSession = async (req, res) => {
    try {
        const { duration } = req.body;
        const participant_id = req.user?.id;

        if (!participant_id) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        // 🚫 BLOCK MULTIPLE ATTEMPTS
        const existing = await Assessment.findByParticipantId(participant_id);
        if (existing && existing.length > 0) {
            return res.status(403).json({
                message: 'You have already completed this assessment. Multiple attempts are not allowed.'
            });
        }

        if (!duration) {
            return res.status(400).json({ message: 'Duration is required' });
        }

        res.status(201).json({
            message: 'Session started successfully',
            participant_id,
            duration,
            session_id: Date.now()
        });
    } catch (error) {
        console.error('Start session error:', error);
        res.status(500).json({ message: error.message });
    }
};

/* ===================== SAVE RESULTS ===================== */
const saveResults = async (req, res) => {
    try {
        const { participant_id, session_id, section, results } = req.body;

        // 🔒 EXTRA SAFETY (DOUBLE CHECK)
        const existing = await Assessment.findByParticipantId(participant_id);
        if (existing && existing.length > 0) {
            return res.status(403).json({
                message: 'Assessment already submitted. Multiple attempts are not allowed.'
            });
        }

        const overall_score = results.digital_adaptability.score;
        const confidence = results.confidence * 100;
        const overall_comments = results.overall_comments;

        const assessmentId = await Assessment.create({
            participant_id,
            session_id,
            section,
            overall_score,
            confidence,
            overall_comments
        });

        const competencies = [];

        Object.entries(results.digital_competence).forEach(([name, data]) => {
            competencies.push({
                name,
                score: data.score,
                rationale: data.rationale,
                evidence: data.evidence,
                type: 'competence'
            });
        });

        Object.entries(results.digital_mindset).forEach(([name, data]) => {
            competencies.push({
                name,
                score: data.score,
                rationale: data.rationale,
                evidence: data.evidence,
                type: 'mindset'
            });
        });

        await Competency.bulkCreate(assessmentId, competencies);

        res.status(201).json({
            message: 'Assessment result saved successfully',
            assessmentId
        });
    } catch (error) {
        console.error('Save result error:', error);
        res.status(500).json({ message: error.message });
    }
};

/* ===================== GET PARTICIPANT RESULTS ===================== */
const getParticipantResults = async (req, res) => {
    try {
        const participantId = req.params.participantId;
        const assessments = await Assessment.findByParticipantId(participantId);
        res.json(assessments);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/* ===================== GET DETAILED RESULT ===================== */
const getDetailedResult = async (req, res) => {
    try {
        const assessmentId = req.params.assessmentId;
        const assessment = await Assessment.getById(assessmentId);

        if (!assessment) {
            return res.status(404).json({ message: 'Assessment not found' });
        }

        const competencies = await Competency.findByAssessmentId(assessmentId);
        res.json({ ...assessment, competencies });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/* ===================== GET ALL RESULTS ===================== */
const getAllResults = async (req, res) => {
    try {
        const assessments = await Assessment.findAll();
        res.json(assessments);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/* ===================== EXPORTS ===================== */
module.exports = {
    checkAssessmentStatus,   // 👈 NEW
    startSession,
    saveResults,
    getParticipantResults,
    getDetailedResult,
    getAllResults
};
