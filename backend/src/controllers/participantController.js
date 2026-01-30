const Participant = require('../models/Participant');
const Assessment = require('../models/Assessment');
const bcrypt = require('bcrypt');

/* =========================================================
   GET PARTICIPANTS (only logged-in company)
   ========================================================= */
const getParticipants = async (req, res) => {
    try {
        const companyId = req.user.id; // company id from token
        const list = await Participant.findByCompanyId(companyId);
        res.json(list);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/* =========================================================
   CREATE PARTICIPANT
   ========================================================= */
const createParticipant = async (req, res) => {
    try {
        const companyId = req.user.id;

        const {
            firstname,
            lastname,
            email,
            password,
            designation,
            level,
            user_id,
            section,
            industry,
            geography,
            company,
            function: function_area,
            division
        } = req.body;

        // Check duplicate email
        const existing = await Participant.findByEmail(email);
        if (existing) {
            // Check if participant has already completed an assessment
            const hasCompleted = await Assessment.hasCompletedAssessment(existing.participant_id);
            if (hasCompleted) {
                return res.status(400).json({ message: 'You have already completed this assessment.' });
            }
            return res.status(400).json({ message: 'Participant email already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const id = await Participant.create({
            company_id: companyId,
            firstname,
            lastname,
            email,
            password: hashedPassword,
            designation,
            level,
            user_id,
            section,
            industry,
            geography,
            company,
            function_area,
            division,
            created_ip: req.ip
        });

        res.status(201).json({
            message: 'Participant created successfully',
            id
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/* =========================================================
   UPDATE PARTICIPANT (OWNERSHIP CHECK)
   ========================================================= */
const updateParticipant = async (req, res) => {
    try {
        const companyId = req.user.id;
        const { id } = req.params;

        const {
            firstname,
            lastname,
            email,
            designation,
            level,
            section,
            industry,
            geography,
            company,
            function: function_area,
            division
        } = req.body;

        const participant = await Participant.findById(id);

        if (!participant) {
            return res.status(404).json({ message: 'Participant not found' });
        }

        // 🔐 Ownership check
        if (participant.company_id !== companyId) {
            return res.status(403).json({ message: 'Unauthorized action' });
        }

        await Participant.update(id, {
            firstname,
            lastname,
            email,
            designation,
            level,
            section,
            industry,
            geography,
            company,
            function_area,
            division
        });

        res.json({ message: 'Participant updated successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/* =========================================================
   DELETE PARTICIPANT (OWNERSHIP CHECK)
   ========================================================= */
const deleteParticipant = async (req, res) => {
    try {
        const companyId = req.user.id;
        const { id } = req.params;

        const participant = await Participant.findById(id);

        if (!participant) {
            return res.status(404).json({ message: 'Participant not found' });
        }

        // 🔐 Ownership check
        if (participant.company_id !== companyId) {
            return res.status(403).json({ message: 'Unauthorized action' });
        }

        await Participant.delete(id);

        res.json({ message: 'Participant deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

/* ========================================================= */

module.exports = {
    getParticipants,
    createParticipant,
    updateParticipant,
    deleteParticipant
};
