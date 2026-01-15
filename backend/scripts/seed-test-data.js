const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

async function seedTestData() {
    console.log('--- Seeding Test Data (Admin & Participant) ---\n');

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

        // Seed Admin Accounts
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
        let adminCompanyId = null;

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
                    if (!adminCompanyId) adminCompanyId = rows[0].company_id;
                } else {
                    console.log(`➕ Creating new admin "${admin.email}"...`);
                    const [result] = await connection.execute(`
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
                    if (!adminCompanyId) adminCompanyId = result.insertId;
                }
            } catch (err) {
                console.error(`   ❌ Error processing ${admin.email}:`, err.message);
            }
        }

        // Get company_id for participant (use first admin's company)
        if (!adminCompanyId) {
            const [companies] = await connection.execute('SELECT company_id FROM companies LIMIT 1');
            if (companies.length > 0) {
                adminCompanyId = companies[0].company_id;
            }
        }

        // Seed Test Participant Account
        if (adminCompanyId) {
            console.log('\n👤 Creating/updating test participant account...\n');
            
            const participant = {
                email: 'participant@example.com',
                password: 'participant123',
                firstname: 'John',
                lastname: 'Doe',
                designation: 'Software Engineer',
                level: 'Level 2 - Junior Management',
                company_id: adminCompanyId
            };

            try {
                const hashedPassword = await bcrypt.hash(participant.password, 10);

                // Check if participant already exists
                const [existing] = await connection.execute(
                    'SELECT * FROM participants WHERE email = ?',
                    [participant.email]
                );

                if (existing.length > 0) {
                    console.log(`📝 Participant "${participant.email}" already exists. Updating password...`);
                    await connection.execute(
                        'UPDATE participants SET password = ?, firstname = ?, lastname = ?, designation = ?, level = ? WHERE email = ?',
                        [hashedPassword, participant.firstname, participant.lastname, participant.designation, participant.level, participant.email]
                    );
                    console.log(`   ✅ Password updated for ${participant.email}`);
                } else {
                    console.log(`➕ Creating new participant "${participant.email}"...`);
                    await connection.execute(`
                        INSERT INTO participants 
                        (company_id, firstname, lastname, email, password, designation, level, created_ip, status, user_id, section, industry, geography, company, function, division)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `, [
                        participant.company_id,
                        participant.firstname,
                        participant.lastname,
                        participant.email,
                        hashedPassword,
                        participant.designation,
                        participant.level,
                        '127.0.0.1',
                        1, // status: active
                        null, // user_id
                        null, // section
                        null, // industry
                        null, // geography
                        null, // company
                        null, // function
                        null  // division
                    ]);
                    console.log(`   ✅ Participant created: ${participant.email}`);
                }
            } catch (err) {
                console.error(`   ❌ Error processing participant:`, err.message);
            }
        }

        // Display credentials
        console.log('\n' + '='.repeat(60));
        console.log('📋 TEST CREDENTIALS');
        console.log('='.repeat(60));
        
        console.log('\n🔐 ADMIN ACCOUNTS (Company Login):');
        adminAccounts.forEach(admin => {
            console.log(`\n   Email:    ${admin.email}`);
            console.log(`   Password: ${admin.password}`);
            console.log(`   Company:  ${admin.company_title}`);
        });
        
        if (adminCompanyId) {
            console.log('\n👤 PARTICIPANT ACCOUNT:');
            console.log(`\n   Email:    participant@example.com`);
            console.log(`   Password: participant123`);
            console.log(`   Name:     John Doe`);
        }
        
        console.log('\n' + '='.repeat(60));
        console.log('💡 Admin Login: POST /api/auth/login');
        console.log('💡 Participant Login: POST /api/auth/participant-login');
        console.log('='.repeat(60) + '\n');

    } catch (error) {
        console.error('\n❌ Error seeding test data:', error.message);
        
        if (error.code === 'ER_ACCESS_DENIED_ERROR') {
            console.error('💡 Hint: Check your DB_USER and DB_PASSWORD in backend/.env');
        } else if (error.code === 'ER_BAD_DB_ERROR') {
            console.error(`💡 Hint: Database "${connectionConfig.database}" does not exist.`);
            console.error('   Run: node scripts/init-db.js to create it.');
        } else if (error.code === 'ECONNREFUSED') {
            console.error('💡 Hint: MySQL server is not running or host is incorrect');
        } else if (error.code === 'ER_NO_SUCH_TABLE') {
            console.error('💡 Hint: Tables do not exist.');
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

seedTestData();

