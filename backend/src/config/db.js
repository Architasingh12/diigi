const mysql = require('mysql2');
const path = require('path');
const result = require('dotenv').config({ path: path.join(__dirname, '../../.env') });

console.log('--- DB Config Debug ---');
console.log('Dotenv Result:', result.error ? result.error : 'Success');
console.log('DB_HOST:', process.env.DB_HOST || 'NOT SET');
console.log('DB_USER:', process.env.DB_USER || 'NOT SET');
console.log('DB_NAME:', process.env.DB_NAME || 'NOT SET');
console.log('DB_PASSWORD:', process.env.DB_PASSWORD ? '***' : 'NOT SET');
console.log('-----------------------');

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
});

// Get promise-based pool
const promisePool = pool.promise();

// Test database connection
async function testConnection() {
    try {
        const connection = await promisePool.getConnection();
        await connection.ping();
        connection.release();
        console.log('✅ Database connection successful!');
        return true;
    } catch (error) {
        console.error('❌ Database connection failed:', error.message);
        if (error.code === 'ER_ACCESS_DENIED_ERROR') {
            console.error('   Hint: Check your DB_USER and DB_PASSWORD in .env file');
        } else if (error.code === 'ER_BAD_DB_ERROR') {
            console.error(`   Hint: Database "${process.env.DB_NAME}" does not exist. Run init-db.js to create it.`);
        } else if (error.code === 'ECONNREFUSED') {
            console.error('   Hint: MySQL server is not running or host is incorrect');
        }
        return false;
    }
}

// Export both pool and test function
module.exports = promisePool;
module.exports.testConnection = testConnection;
module.exports.pool = pool;
