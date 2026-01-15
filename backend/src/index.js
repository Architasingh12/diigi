const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const db = require('./config/db');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', async (req, res) => {
    try {
        await db.execute('SELECT 1');
        res.json({ 
            status: 'healthy', 
            database: 'connected',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(503).json({ 
            status: 'unhealthy', 
            database: 'disconnected',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/participants', require('./routes/participantRoutes'));
app.use('/api/companies', require('./routes/companyRoutes'));
app.use('/api/assessments', require('./routes/assessmentRoutes'));

// Routes Placeholder
app.get('/', (req, res) => {
    res.json({ message: 'Digi-Ready Backend API is running' });
});

// Start Server with database connection check
async function startServer() {
    // Test database connection before starting server
    const dbConnected = await db.testConnection();
    
    if (!dbConnected) {
        console.error('\n⚠️  Warning: Database connection failed. Server will start but API may not work correctly.');
        console.error('   Please check your database configuration and ensure MySQL is running.\n');
    }
    
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
        console.log(`Health check available at http://localhost:${PORT}/health`);
    });
}

startServer();
