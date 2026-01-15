const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function seedAdmin() {
    console.log('--- Seeding Admin Credentials for Testing ---\n');

    // Check environment variables
    const requiredVars = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'];
    const missingVars = requiredVars.filter(varName => !process.env[varName]);
    
    if (missingVars.length > 0) {
        console.error('❌ Missing required environment variables:', missingVars.join(', '));
        console.error('Please create a .env file in the backend directory.\n');
        process.exit(1);
    }

    const connectionConfig = {
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'digi_ready'
    };

    let connection;

    try {
        console.log(`📡 Connecting to database "${connectionConfig.database}"...`);
        connection = await mysql.createConnection(connectionConfig);
        console.log('✅ Connected successfully\n');

        // Test admin credentials
        const adminAccounts = [
            {
                email: 'admin@example.com',
                password: 'admin123',
                firstname: 'System',
                lastname: 'Admin',
                company_title: 'DigiReady Corp',
                license_qty: 100,
                status: 1
            },
            {
                email: 'test@example.com',
                password: 'test123',
                firstname: 'Test',
                lastname: 'User',
                company_title: 'Test Company',
                license_qty: 50,
                status: 1
            }
        ];

        console.log('🔐 Creating/updating admin accounts...\n');

        for (const admin of adminAccounts) {
            try {
                const hashedPassword = await bcrypt.hash(admin.password, 10);

                // Check if admin already exists
                const [rows] = await connection.execute(
                    'SELECT * FROM companies WHERE email = ?', 
                    [admin.email]
                );

                if (rows.length > 0) {
                    console.log(`📝 Admin "${admin.email}" already exists. Updating password...`);
                    await connection.execute(
                        'UPDATE companies SET password = ?, firstname = ?, lastname = ?, company_title = ?, license_qty = ?, status = ? WHERE email = ?',
                        [hashedPassword, admin.firstname, admin.lastname, admin.company_title, admin.license_qty, admin.status, admin.email]
                    );
                    console.log(`   ✅ Password updated for ${admin.email}`);
                } else {
                    console.log(`➕ Creating new admin "${admin.email}"...`);
                    await connection.execute(`
                        INSERT INTO companies 
                        (firstname, lastname, company_title, email, password, license_qty, created_ip, email_addresses, status, phone)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `, [
                        admin.firstname,
                        admin.lastname,
                        admin.company_title,
                        admin.email,
                        hashedPassword,
                        admin.license_qty,
                        '127.0.0.1',
                        '',
                        admin.status,
                        null
                    ]);
                    console.log(`   ✅ Admin created: ${admin.email}`);
                }
            } catch (err) {
                console.error(`   ❌ Error processing ${admin.email}:`, err.message);
            }
        }

        console.log('\n' + '='.repeat(50));
        console.log('📋 TEST ADMIN CREDENTIALS');
        console.log('='.repeat(50));
        adminAccounts.forEach(admin => {
            console.log(`\nEmail:    ${admin.email}`);
            console.log(`Password: ${admin.password}`);
            console.log(`Company:  ${admin.company_title}`);
        });
        console.log('\n' + '='.repeat(50));
        console.log('💡 Use these credentials to login at /api/auth/login');
        console.log('='.repeat(50) + '\n');

    } catch (error) {
        console.error('\n❌ Error seeding admin:', error.message);
        
        if (error.code === 'ER_ACCESS_DENIED_ERROR') {
            console.error('💡 Hint: Check your DB_USER and DB_PASSWORD in backend/.env');
        } else if (error.code === 'ER_BAD_DB_ERROR') {
            console.error(`💡 Hint: Database "${connectionConfig.database}" does not exist.`);
            console.error('   Run: node scripts/init-db.js to create it.');
        } else if (error.code === 'ECONNREFUSED') {
            console.error('💡 Hint: MySQL server is not running or host is incorrect');
        } else if (error.code === 'ER_NO_SUCH_TABLE') {
            console.error('💡 Hint: Companies table does not exist.');
            console.error('   Run: node scripts/init-db.js to create tables.');
        }
        
        process.exit(1);
    } finally {
        if (connection) {
            await connection.end();
            console.log('🔌 Connection closed.');
        }
    }
}

seedAdmin();
