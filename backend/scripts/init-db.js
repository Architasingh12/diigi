const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function initDB() {
    console.log('--- Digi-Ready Database Initialization ---\n');

    // Check environment variables
    const requiredVars = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'];
    const missingVars = requiredVars.filter(varName => !process.env[varName]);
    
    if (missingVars.length > 0) {
        console.error('❌ Missing required environment variables:', missingVars.join(', '));
        console.error('Please create a .env file in the backend directory with:');
        console.error('  DB_HOST=localhost');
        console.error('  DB_USER=root');
        console.error('  DB_PASSWORD=your_password');
        console.error('  DB_NAME=digi_ready');
        process.exit(1);
    }

    const connectionConfig = {
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        multipleStatements: true
    };

    let connection;

    try {
        console.log(`📡 Connecting to MySQL at ${connectionConfig.host}...`);
        connection = await mysql.createConnection(connectionConfig);
        console.log('✅ Connected to MySQL server\n');

        const dbName = process.env.DB_NAME || 'digi_ready';
        console.log(`📦 Creating database "${dbName}" if it doesn't exist...`);
        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
        await connection.query(`USE \`${dbName}\``);
        console.log(`✅ Database "${dbName}" is ready\n`);

        console.log('📄 Reading schema.sql...');
        const schemaPath = path.join(__dirname, '../../database/schema.sql');
        
        if (!fs.existsSync(schemaPath)) {
            throw new Error(`Schema file not found at: ${schemaPath}`);
        }
        
        const schemaSql = fs.readFileSync(schemaPath, 'utf8');

        console.log('⚙️  Executing schema queries...');
        await connection.query(schemaSql);

        // Verify tables were created
        const [tables] = await connection.query('SHOW TABLES');
        console.log(`\n✅ Database initialized successfully!`);
        console.log(`📊 Created tables: ${tables.map(t => Object.values(t)[0]).join(', ')}\n`);
        
    } catch (error) {
        console.error('\n❌ Error during database initialization:');
        console.error(`   ${error.message}\n`);
        
        if (error.code === 'ER_ACCESS_DENIED_ERROR') {
            console.error('💡 Hint: Check your DB_USER and DB_PASSWORD in backend/.env');
        } else if (error.code === 'ECONNREFUSED') {
            console.error('💡 Hint: MySQL server is not running or host is incorrect');
            console.error(`   Make sure MySQL is running on ${connectionConfig.host}`);
        } else if (error.code === 'ENOENT') {
            console.error('💡 Hint: Schema file not found. Check the path.');
        } else {
            console.error('💡 Check your database configuration and ensure MySQL is running');
        }
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
            console.log('🔌 Connection closed.');
        }
    }
}

initDB();
