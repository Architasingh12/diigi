const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function testConnection() {
    console.log('--- Database Connection Test ---\n');
    
    // Check environment variables
    const requiredVars = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'];
    const missingVars = requiredVars.filter(varName => !process.env[varName]);
    
    if (missingVars.length > 0) {
        console.error('❌ Missing required environment variables:', missingVars.join(', '));
        console.error('Please create a .env file in the backend directory.\n');
        process.exit(1);
    }
    
    console.log('Configuration:');
    console.log('  DB_HOST:', process.env.DB_HOST);
    console.log('  DB_USER:', process.env.DB_USER);
    console.log('  DB_NAME:', process.env.DB_NAME);
    console.log('  DB_PASSWORD:', process.env.DB_PASSWORD ? '***' : 'NOT SET');
    console.log('');

    try {
        console.log('🔌 Attempting to connect...');
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST,
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME
        });
        
        // Test the connection with a simple query
        await connection.ping();
        console.log('✅ Connection Successful!\n');
        
        // Check if tables exist
        const [tables] = await connection.query('SHOW TABLES');
        if (tables.length > 0) {
            console.log(`📊 Found ${tables.length} table(s):`);
            tables.forEach(table => {
                console.log(`   - ${Object.values(table)[0]}`);
            });
        } else {
            console.log('⚠️  No tables found. Run init-db.js to create tables.');
        }
        
        await connection.end();
        console.log('\n✅ Database is ready to use!');
    } catch (error) {
        console.error('\n❌ Connection Failed:', error.message);
        
        if (error.code === 'ER_ACCESS_DENIED_ERROR') {
            console.error('\n💡 Hint: Check your DB_USER and DB_PASSWORD in backend/.env');
        } else if (error.code === 'ER_BAD_DB_ERROR') {
            console.error(`\n💡 Hint: Database "${process.env.DB_NAME}" does not exist.`);
            console.error('   Run: node scripts/init-db.js to create it.');
        } else if (error.code === 'ECONNREFUSED') {
            console.error(`\n💡 Hint: MySQL server is not running or host "${process.env.DB_HOST}" is incorrect.`);
            console.error('   Make sure MySQL is running and the host is correct.');
        }
        
        process.exit(1);
    }
}

testConnection();
