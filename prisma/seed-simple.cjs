// Simple seed script using direct SQL
const { Client } = require('pg')
const bcrypt = require('bcrypt')

const client = new Client({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/ajotoo'
})

async function seed() {
  try {
    await client.connect()
    console.log('🌱 Connected to database')
    
    // Create super admin
    const hashedPassword = await bcrypt.hash('SuperAdmin@2024', 10)
    await client.query(`
      INSERT INTO "User" (id, email, password, "firstName", "lastName", phone, role, "isActive", "kycStatus", "createdAt", "updatedAt")
      VALUES (
        gen_random_uuid(),
        'superadmin@ajotee.com',
        $1,
        'System',
        'Administrator',
        '08012345678',
        'super_admin',
        true,
        'verified',
        NOW(),
        NOW()
      )
    `, [hashedPassword])
    
    console.log('✅ Super admin created')
    
    // Create sample organizations
    const orgNames = [
      'Lagos Cooperative Society', 'Abuja Thrift Union', 'Ibadan Community Group',
      'Port Harcourt Savings Club', 'Kano Investment Circle'
    ]
    
    for (const orgName of orgNames) {
      await client.query(`
        INSERT INTO "Organization" (id, name, description, website, "isActive", "createdAt", "updatedAt")
        VALUES (
          gen_random_uuid(),
          $1,
          $2,
          $3,
          true,
          NOW(),
          NOW()
        )
      `, [
        orgName,
        `${orgName} - A trusted community savings and investment platform`,
        `https://${orgName.toLowerCase().replace(/\s+/g, '-')}.com`
      ])
    }
    
    console.log('✅ Sample organizations created')
    console.log('🎉 Basic seeding completed!')
    
  } catch (error) {
    console.error('❌ Seeding failed:', error)
  } finally {
    await client.end()
  }
}

seed()