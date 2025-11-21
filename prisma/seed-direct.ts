// Direct SQL seed script - doesn't require Prisma client
import { Client } from 'pg'
import bcrypt from 'bcrypt'

const client = new Client({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/ajo'
})

// Helper functions
const randomDate = (start: Date, end: Date) => {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()))
}

const randomInt = (min: number, max: number) => {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

const randomChoice = <T>(array: T[]): T => {
  return array[Math.floor(Math.random() * array.length)]
}

const generateNigerianName = () => {
  const firstNames = [
    'Adebayo', 'Chinwe', 'Emeka', 'Fatima', 'Ibrahim', 'Joyce', 'Kabir', 'Loveth',
    'Mohammed', 'Ngozi', 'Oluwaseun', 'Peace', 'Quadri', 'Rasheedat', 'Samuel',
    'Temitope', 'Uche', 'Victoria', 'Yusuf', 'Zainab', 'Abdul', 'Blessing', 'Chidi',
    'Dorcas', 'Esther', 'Folake', 'Grace', 'Hassan', 'Ifeanyi', 'John'
  ]
  
  const lastNames = [
    'Adeyemi', 'Bello', 'Chukwu', 'Danjuma', 'Eze', 'Fashola', 'Gbadamosi', 'Hassan',
    'Ibeh', 'Johnson', 'Kolawole', 'Lawal', 'Mohammed', 'Nwankwo', 'Okafor', 'Peter',
    'Quadri', 'Rabiu', 'Suleiman', 'Tijani', 'Umar', 'Victor', 'Williams', 'Yakubu',
    'Zakari', 'Abubakar', 'Balogun', 'Chukwuma', 'Dauda', 'Etim'
  ]
  
  return {
    firstName: randomChoice(firstNames),
    lastName: randomChoice(lastNames)
  }
}

const generateNigerianPhone = () => {
  const prefixes = ['080', '081', '070', '090', '071', '091']
  const prefix = randomChoice(prefixes)
  const suffix = Math.random().toString().slice(2, 10)
  return prefix + suffix
}

const generateEmail = (firstName: string, lastName: string) => {
  const domains = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com']
  const domain = randomChoice(domains)
  const randomNum = Math.floor(Math.random() * 1000) // Add random number to ensure uniqueness
  return `${firstName.toLowerCase()}.${lastName.toLowerCase()}${randomNum}@${domain}`
}

async function seed() {
  try {
    await client.connect()
    console.log('🌱 Connected to database')
    
    // Clear existing data first (in correct order due to foreign keys)
    console.log('🧹 Clearing existing data...')
    await client.query('DELETE FROM "ChatMessage"')
    await client.query('DELETE FROM "UserActivity"')
    await client.query('DELETE FROM "Notification"')
    await client.query('DELETE FROM "AgentMetric"')
    await client.query('DELETE FROM "Transaction"')
    await client.query('DELETE FROM "Contribution"')
    await client.query('DELETE FROM "GroupMembership"')
    await client.query('DELETE FROM "ChatChannel"')
    await client.query('DELETE FROM "Agent"')
    await client.query('DELETE FROM "Member"')
    await client.query('DELETE FROM "Group"')
    await client.query('DELETE FROM "PaymentConfig"')
    await client.query('DELETE FROM "OrganizationSetting"')
    await client.query('DELETE FROM "Organization"')
    await client.query('DELETE FROM "User"')
    console.log('✅ Existing data cleared')
    
    // Create super admin
    const hashedPassword = await bcrypt.hash('SuperAdmin@2024', 10)
    const superAdminId = crypto.randomUUID()
    
    await client.query(`
      INSERT INTO "User" (id, email, password, "firstName", "lastName", phone, role, "isActive", "kycStatus", "createdAt", "updatedAt")
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
    `, [
      superAdminId,
      'superadmin@ajotee.com',
      hashedPassword,
      'System',
      'Administrator',
      '08012345678',
      'super_admin',
      true,
      'verified'
    ])
    
    console.log('✅ Super admin created')
    
    // Create organizations
    const orgNames = [
      'Lagos Cooperative Society', 'Abuja Thrift Union', 'Ibadan Community Group',
      'Port Harcourt Savings Club', 'Kano Investment Circle', 'Enugu Welfare Association',
      'Calabar Mutual Fund', 'Jos Community Bank', 'Benin Cooperative Bank', 'Uyo Thrift Group'
    ]
    
    const orgIds = []
    for (const orgName of orgNames) {
      const orgId = crypto.randomUUID()
      orgIds.push(orgId)
      
      await client.query(`
        INSERT INTO "Organization" (id, name, "createdAt")
        VALUES ($1, $2, NOW())
      `, [
        orgId,
        orgName
      ])
      
      // Create Organization Settings
      await client.query(`
        INSERT INTO "OrganizationSetting" (id, "orgId", "defaultCommissionRate", "maxGroupSize", "contributionReminderDays", timezone, currency, locale, "createdAt", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
      `, [
        crypto.randomUUID(),
        orgId,
        randomInt(3, 8) / 100,
        randomInt(15, 30),
        randomInt(1, 5),
        'Africa/Lagos',
        'NGN',
        'en-NG'
      ])
      
      // Create Payment Config
      await client.query(`
        INSERT INTO "PaymentConfig" (id, "orgId", "paystackPublicKey", "paystackSecretKey", "flutterwavePublicKey", "flutterwaveSecretKey", "webhookSecret", "isActive", "createdAt", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
      `, [
        crypto.randomUUID(),
        orgId,
        `pk_test_${crypto.randomUUID().replace(/-/g, '')}`,
        `sk_test_${crypto.randomUUID().replace(/-/g, '')}`,
        `FLWPUBK_TEST-${crypto.randomUUID().replace(/-/g, '')}`,
        `FLWSECK_TEST-${crypto.randomUUID().replace(/-/g, '')}`,
        crypto.randomUUID(),
        true
      ])
    }
    
    console.log(`✅ ${orgNames.length} organizations created`)
    
    // Create users with different roles
    const userIds = []
    
    // Create Org Admins
    for (const orgId of orgIds) {
      const { firstName, lastName } = generateNigerianName()
      const userId = crypto.randomUUID()
      userIds.push(userId)
      
      await client.query(`
        INSERT INTO "User" (id, email, password, "firstName", "lastName", phone, role, "orgId", "isActive", "kycStatus", "createdAt", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
      `, [
        userId,
        generateEmail(firstName, lastName),
        await bcrypt.hash('Admin@2024', 10),
        firstName,
        lastName,
        generateNigerianPhone(),
        'org_admin',
        orgId,
        true,
        'verified'
      ])
    }
    
    // Create Agents
    for (let i = 0; i < 25; i++) {
      const { firstName, lastName } = generateNigerianName()
      const userId = crypto.randomUUID()
      const orgId = randomChoice(orgIds)
      userIds.push(userId)
      
      await client.query(`
        INSERT INTO "User" (id, email, password, "firstName", "lastName", phone, role, "orgId", "isActive", "kycStatus", "createdAt", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
      `, [
        userId,
        generateEmail(firstName, lastName),
        await bcrypt.hash('Agent@2024', 10),
        firstName,
        lastName,
        generateNigerianPhone(),
        'agent',
        orgId,
        true,
        randomChoice(['pending', 'verified', 'rejected'])
      ])
      
      // Create Agent Profile
      await client.query(`
        INSERT INTO "Agent" (id, "userId", "orgId", "commissionRate", territory, "isActive", "createdAt", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
      `, [
        crypto.randomUUID(),
        userId,
        orgId,
        randomInt(2, 10) / 100,
        randomChoice(['Lagos', 'Abuja', 'Ibadan', 'Port Harcourt', 'Kano', 'Enugu', 'Calabar', 'Jos', 'Benin', 'Uyo']),
        true
      ])
    }
    
    // Create Members
    for (let i = 0; i < 200; i++) {
      const { firstName, lastName } = generateNigerianName()
      const userId = crypto.randomUUID()
      const orgId = randomChoice(orgIds)
      userIds.push(userId)
      
      await client.query(`
        INSERT INTO "User" (id, email, password, "firstName", "lastName", phone, role, "orgId", "isActive", "kycStatus", "createdAt", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
      `, [
        userId,
        generateEmail(firstName, lastName),
        await bcrypt.hash('Member@2024', 10),
        firstName,
        lastName,
        generateNigerianPhone(),
        'member',
        orgId,
        true,
        randomChoice(['pending', 'verified', 'rejected', 'expired'])
      ])
    }
    
    console.log(`✅ ${userIds.length} users created`)
    
    // Create Groups
    const groupNames = [
      'Elite Savers', 'Diamond Circle', 'Golden Group', 'Premium Collective',
      'Unity Cooperative', 'Prosperity Club', 'Harmony Savings', 'Success Circle',
      'Trust Union', 'Wealth Builders', 'Future Savers', 'Community Trust',
      'Progressive Group', 'Mutual Benefits', 'Shared Dreams', 'Growth Circle',
      'Solidarity Fund', 'Partnership Pool', 'Collective Wealth', 'Vision Group'
    ]
    
    const groupIds = []
    for (let i = 0; i < 40; i++) {
      const orgId = randomChoice(orgIds)
      const groupId = crypto.randomUUID()
      groupIds.push(groupId)
      
      await client.query(`
        INSERT INTO "Group" (id, "orgId", name, "cycleRule", "createdAt")
        VALUES ($1, $2, $3, $4, NOW())
      `, [
        groupId,
        orgId,
        `${randomChoice(groupNames)} ${i + 1}`,
        randomChoice(['weekly-rotation', 'monthly-rotation', 'bi-weekly-rotation'])
      ])
      
      // Create Chat Channel for Group
      await client.query(`
        INSERT INTO "ChatChannel" (id, "orgId", "groupId", name, type, "createdAt", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
      `, [
        crypto.randomUUID(),
        orgId,
        groupId,
        `${randomChoice(groupNames)} ${i + 1} Chat`,
        'group'
      ])
    }
    
    console.log(`✅ ${groupIds.length} groups created`)
    
    // Create Members (Legacy) and Group Memberships
    const twoYearsAgo = new Date()
    twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2)
    
    const memberIds = []
    for (const userId of userIds) {
      // Get user details
      const userResult = await client.query('SELECT * FROM "User" WHERE id = $1', [userId])
      const user = userResult.rows[0]
      
      if (user && user.role === 'member') {
        // Create legacy member record
        const memberId = crypto.randomUUID()
        memberIds.push(memberId)
        
        await client.query(`
          INSERT INTO "Member" (id, "orgId", name, status, "createdAt")
          VALUES ($1, $2, $3, $4, $5)
        `, [
          memberId,
          user.orgId,
          `${user.firstName} ${user.lastName}`,
          'active',
          randomDate(twoYearsAgo, new Date())
        ])
        
        // Add to random groups
        const numGroups = randomInt(1, 4)
        const selectedGroups = groupIds.sort(() => 0.5 - Math.random()).slice(0, numGroups)
        
        for (const groupId of selectedGroups) {
          await client.query(`
            INSERT INTO "GroupMembership" (id, "groupId", "memberId", "joinedAt")
            VALUES ($1, $2, $3, $4)
          `, [
            crypto.randomUUID(),
            groupId,
            memberId,
            randomDate(twoYearsAgo, new Date())
          ])
        }
      }
    }
    
    console.log(`✅ ${memberIds.length} members created with group memberships`)
    
    // Create Contributions (2+ years of data)
    console.log('💰 Creating contributions (this may take a while)...')
    let contributionCount = 0
    
    for (const groupId of groupIds) {
      const membershipsResult = await client.query(
        'SELECT * FROM "GroupMembership" WHERE "groupId" = $1 AND "isActive" = true',
        [groupId]
      )
      const memberships = membershipsResult.rows
      
      if (memberships.length > 0) {
        // Create contributions for the past 2+ years
        const startDate = new Date(twoYearsAgo)
        const endDate = new Date()
        
        let currentDate = new Date(startDate)
        while (currentDate <= endDate) {
          // Weekly contributions
          for (const membership of memberships) {
            if (Math.random() > 0.1) { // 90% participation rate
              await client.query(`
                INSERT INTO "Contribution" (id, "groupId", "memberId", amount, date)
                VALUES ($1, $2, $3, $4, $5)
              `, [
                crypto.randomUUID(),
                groupId,
                membership.memberId,
                randomInt(1000, 20000),
                new Date(currentDate)
              ])
              contributionCount++
            }
          }
          
          // Move to next week
          currentDate.setDate(currentDate.getDate() + 7)
        }
      }
    }
    
    console.log(`✅ ${contributionCount} contributions created successfully`)
    
    // Create Transactions
    console.log('💳 Creating transactions...')
    let transactionCount = 0
    
    for (let i = 0; i < 500; i++) {
      const userId = randomChoice(userIds)
      const userResult = await client.query('SELECT * FROM "User" WHERE id = $1', [userId])
      const user = userResult.rows[0]
      
      if (user && user.orgId) {
        await client.query(`
        INSERT INTO "Transaction" (id, "userId", "orgId", amount, type, status, reference, "createdAt")
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      `, [
        crypto.randomUUID(),
        userId,
        user.orgId,
        randomInt(5000, 100000),
        randomChoice(['contribution', 'withdrawal', 'commission', 'fee']),
        randomChoice(['pending', 'completed', 'failed', 'refunded', 'cancelled']),
        `TXN${Date.now()}${randomInt(100000, 999999)}`
      ])
        transactionCount++
      }
    }
    
    console.log(`✅ ${transactionCount} transactions created successfully`)
    
    // Create Agent Metrics
    console.log('📊 Creating agent metrics...')
    let metricCount = 0
    
    const agentsResult = await client.query('SELECT * FROM "Agent"')
    const agents = agentsResult.rows
    
    for (const agent of agents) {
      // Create monthly metrics for the past 2 years
      let currentDate = new Date(twoYearsAgo)
      while (currentDate <= new Date()) {
        await client.query(`
          INSERT INTO "AgentMetric" (id, "agentId", "metricType", value, period)
          VALUES ($1, $2, $3, $4, $5)
        `, [
          crypto.randomUUID(),
          agent.id,
          'members_recruited',
          randomInt(1, 10),
          'monthly'
        ])
        
        await client.query(`
          INSERT INTO "AgentMetric" (id, "agentId", "metricType", value, period)
          VALUES ($1, $2, $3, $4, $5)
        `, [
          crypto.randomUUID(),
          agent.id,
          'groups_formed',
          randomInt(0, 3),
          'monthly'
        ])
        
        await client.query(`
          INSERT INTO "AgentMetric" (id, "agentId", "metricType", value, period)
          VALUES ($1, $2, $3, $4, $5)
        `, [
          crypto.randomUUID(),
          agent.id,
          'commission_earned',
          randomInt(5000, 50000),
          'monthly'
        ])
        
        metricCount += 3
        currentDate.setMonth(currentDate.getMonth() + 1)
      }
    }
    
    console.log(`✅ ${metricCount} agent metrics created successfully`)
    
    // Create Notifications
    console.log('🔔 Creating notifications...')
    let notificationCount = 0
    
    const notificationTypes = ['email', 'sms', 'push', 'in_app']
    
    for (let i = 0; i < 300; i++) {
      const userId = randomChoice(userIds)
      const userResult = await client.query('SELECT * FROM "User" WHERE id = $1', [userId])
      const user = userResult.rows[0]
      const type = randomChoice(notificationTypes)
      
      if (user && user.orgId) {
        await client.query(`
          INSERT INTO "Notification" (id, "userId", "orgId", type, title, content, "createdAt")
          VALUES ($1, $2, $3, $4, $5, $6, NOW())
        `, [
          crypto.randomUUID(),
          userId,
          user.orgId,
          type,
          randomChoice([
            'Contribution Reminder',
            'Payment Received',
            'Group Update',
            'New Member Joined',
            'Cycle Completed',
            'Withdrawal Processed',
            'KYC Status Update',
            'Commission Earned'
          ]),
          randomChoice([
            'Your contribution of ₦10,000 is due tomorrow',
            'Payment of ₦5,000 has been received successfully',
            'New member joined your savings group',
            'Your withdrawal request has been processed',
            'Your KYC verification has been completed',
            'You have earned ₦2,500 in commission this month'
          ])
        ])
        notificationCount++
      }
    }
    
    console.log(`✅ ${notificationCount} notifications created successfully`)
    
    // Create User Activities
    console.log('📱 Creating user activities...')
    let activityCount = 0
    
    const activities = ['login', 'logout', 'created_group', 'made_contribution', 'joined_group', 'updated_profile']
    
    for (const userId of userIds) {
      // Create 10-50 activities per user
      const numActivities = randomInt(10, 50)
      for (let i = 0; i < numActivities; i++) {
        await client.query(`
          INSERT INTO "UserActivity" (id, "userId", action, "createdAt")
          VALUES ($1, $2, $3, $4)
        `, [
          crypto.randomUUID(),
          userId,
          randomChoice(activities),
          randomDate(twoYearsAgo, new Date())
        ])
        activityCount++
      }
    }
    
    console.log(`✅ ${activityCount} user activities created successfully`)
    
    // Create Chat Messages
    console.log('💬 Creating chat messages...')
    let messageCount = 0
    
    const channelsResult = await client.query('SELECT * FROM "ChatChannel"')
    const channels = channelsResult.rows
    
    for (const channel of channels) {
      // Create 20-100 messages per channel using random users from the same org
      const numMessages = randomInt(20, 100)
      
      for (let i = 0; i < numMessages; i++) {
        // Get a random user from the same organization as the channel
        const userResult = await client.query(
          'SELECT * FROM "User" WHERE "orgId" = $1 AND role = $2 ORDER BY RANDOM() LIMIT 1',
          [channel.orgId, 'member']
        )
        const user = userResult.rows[0]
        
        if (user) {
          await client.query(`
            INSERT INTO "ChatMessage" (id, "channelId", "userId", content, "createdAt")
            VALUES ($1, $2, $3, $4, $5)
          `, [
            crypto.randomUUID(),
            channel.id,
            user.id,
            randomChoice([
              'Good morning everyone!',
              'I have made my contribution for this week',
              'When is the next meeting?',
              'Thank you all for your support',
              'I will be late for the meeting',
              'Congratulations to everyone!',
              'Please remember to make your contributions',
              'Happy weekend to all members',
              'I have a question about the savings plan',
              'Well done everyone, keep it up!'
            ]),
            randomDate(twoYearsAgo, new Date())
          ])
          messageCount++
        }
      }
    }
    
    console.log(`✅ ${messageCount} chat messages created successfully`)
    
    console.log('🎉 Database seeding completed successfully!')
    console.log('📊 Summary:')
    console.log(`   - 1 Super Admin`)
    console.log(`   - ${orgIds.length} Organizations`)
    console.log(`   - ${userIds.length} Users (including admins, agents, members)`)
    console.log(`   - ${groupIds.length} Groups`)
    console.log(`   - ${contributionCount} Contributions (2+ years of data)`)
    console.log(`   - ${transactionCount} Transactions`)
    console.log(`   - ${channels.length} Chat Channels`)
    console.log(`   - ${metricCount} Agent metrics`)
    console.log(`   - ${notificationCount} Notifications`)
    console.log(`   - ${activityCount} User activities`)
    console.log(`   - ${messageCount} Chat messages`)
    
  } catch (error) {
    console.error('❌ Seeding failed:', error)
  } finally {
    await client.end()
  }
}

// Add crypto import for UUID generation
import { randomUUID as cryptoRandomUUID } from 'crypto'
const crypto = { randomUUID: cryptoRandomUUID }

seed()