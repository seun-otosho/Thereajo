import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcrypt'
import { v4 as uuidv4 } from 'uuid'

const prisma = new PrismaClient()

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
  return `${firstName.toLowerCase()}.${lastName.toLowerCase()}@${domain}`
}

async function main() {
  console.log('🌱 Starting comprehensive database seeding...')
  
  // Clear existing data
  console.log('🧹 Clearing existing data...')
  await prisma.chatMessage.deleteMany()
  await prisma.chatChannel.deleteMany()
  await prisma.notification.deleteMany()
  await prisma.transaction.deleteMany()
  await prisma.contribution.deleteMany()
  await prisma.groupMembership.deleteMany()
  await prisma.groupInvitation.deleteMany()
  await prisma.group.deleteMany()
  await prisma.agentMetric.deleteMany()
  await prisma.agent.deleteMany()
  await prisma.userActivity.deleteMany()
  await prisma.refreshToken.deleteMany()
  await prisma.member.deleteMany()
  await prisma.organizationSetting.deleteMany()
  await prisma.paymentConfig.deleteMany()
  await prisma.organization.deleteMany()
  await prisma.user.deleteMany()
  
  console.log('✅ Data cleared successfully')
  
  // Create Super Admin
  console.log('👤 Creating super admin...')
  const superAdmin = await prisma.user.create({
    data: {
      email: 'superadmin@ajotee.com',
      password: await bcrypt.hash('SuperAdmin@2024', 10),
      firstName: 'System',
      lastName: 'Administrator',
      phone: '08012345678',
      role: 'super_admin',
      isActive: true,
      kycStatus: 'verified'
    }
  })
  
  // Create Organizations
  console.log('🏢 Creating organizations...')
  const organizations = []
  const orgNames = [
    'Lagos Cooperative Society', 'Abuja Thrift Union', 'Ibadan Community Group',
    'Port Harcourt Savings Club', 'Kano Investment Circle', 'Enugu Welfare Association',
    'Calabar Mutual Fund', 'Jos Community Bank', 'Benin Cooperative Bank', 'Uyo Thrift Group'
  ]
  
  for (let i = 0; i < 10; i++) {
    const org = await prisma.organization.create({
      data: {
        name: orgNames[i],
        description: `${orgNames[i]} - A trusted community savings and investment platform`,
        website: `https://${orgNames[i].toLowerCase().replace(/\s+/g, '-')}.com`,
        logo: `https://via.placeholder.com/150?text=${orgNames[i].substring(0, 3)}`,
        isActive: true
      }
    })
    organizations.push(org)
    
    // Create Organization Settings
    await prisma.organizationSetting.create({
      data: {
        orgId: org.id,
        defaultCommissionRate: randomInt(3, 8) / 100,
        maxGroupSize: randomInt(15, 30),
        contributionReminderDays: randomInt(1, 5),
        timezone: 'Africa/Lagos',
        currency: 'NGN',
        locale: 'en-NG'
      }
    })
    
    // Create Payment Config
    await prisma.paymentConfig.create({
      data: {
        orgId: org.id,
        paystackPublicKey: `pk_test_${uuidv4().replace(/-/g, '')}`,
        paystackSecretKey: `sk_test_${uuidv4().replace(/-/g, '')}`,
        flutterwavePublicKey: `FLWPUBK_TEST-${uuidv4().replace(/-/g, '')}`,
        flutterwaveSecretKey: `FLWSECK_TEST-${uuidv4().replace(/-/g, '')}`,
        webhookSecret: uuidv4(),
        isActive: true
      }
    })
  }
  
  console.log('✅ Organizations created successfully')
  
  // Create Users with different roles
  console.log('👥 Creating users...')
  const users = []
  
  // Create Org Admins
  for (const org of organizations) {
    const { firstName, lastName } = generateNigerianName()
    const admin = await prisma.user.create({
      data: {
        email: generateEmail(firstName, lastName),
        password: await bcrypt.hash('Admin@2024', 10),
        firstName,
        lastName,
        phone: generateNigerianPhone(),
        role: 'org_admin',
        orgId: org.id,
        isActive: true,
        kycStatus: 'verified'
      }
    })
    users.push(admin)
  }
  
  // Create Agents
  for (let i = 0; i < 25; i++) {
    const { firstName, lastName } = generateNigerianName()
    const agent = await prisma.user.create({
      data: {
        email: generateEmail(firstName, lastName),
        password: await bcrypt.hash('Agent@2024', 10),
        firstName,
        lastName,
        phone: generateNigerianPhone(),
        role: 'agent',
        orgId: randomChoice(organizations).id,
        isActive: true,
        kycStatus: randomChoice(['pending', 'verified', 'rejected'])
      }
    })
    users.push(agent)
    
    // Create Agent Profile
    await prisma.agent.create({
      data: {
        userId: agent.id,
        orgId: agent.orgId!,
        commissionRate: randomInt(2, 10) / 100,
        territory: randomChoice(['Lagos', 'Abuja', 'Ibadan', 'Port Harcourt', 'Kano', 'Enugu', 'Calabar', 'Jos', 'Benin', 'Uyo']),
        isActive: true
      }
    })
  }
  
  // Create Members
  for (let i = 0; i < 200; i++) {
    const { firstName, lastName } = generateNigerianName()
    const member = await prisma.user.create({
      data: {
        email: generateEmail(firstName, lastName),
        password: await bcrypt.hash('Member@2024', 10),
        firstName,
        lastName,
        phone: generateNigerianPhone(),
        role: 'member',
        orgId: randomChoice(organizations).id,
        isActive: true,
        kycStatus: randomChoice(['pending', 'verified', 'rejected', 'expired'])
      }
    })
    users.push(member)
  }
  
  console.log('✅ Users created successfully')
  
  // Create Groups
  console.log('👥 Creating groups...')
  const groups = []
  const groupNames = [
    'Elite Savers', 'Diamond Circle', 'Golden Group', 'Premium Collective',
    'Unity Cooperative', 'Prosperity Club', 'Harmony Savings', 'Success Circle',
    'Trust Union', 'Wealth Builders', 'Future Savers', 'Community Trust',
    'Progressive Group', 'Mutual Benefits', 'Shared Dreams', 'Growth Circle',
    'Solidarity Fund', 'Partnership Pool', 'Collective Wealth', 'Vision Group'
  ]
  
  for (let i = 0; i < 40; i++) {
    const org = randomChoice(organizations)
    const group = await prisma.group.create({
      data: {
        orgId: org.id,
        name: `${randomChoice(groupNames)} ${i + 1}`,
        description: `A trusted savings group for ${org.name} members`,
        cycleRule: randomChoice(['weekly-rotation', 'monthly-rotation', 'bi-weekly-rotation']),
        targetAmount: randomInt(50000, 500000),
        maxMembers: randomInt(10, 25),
        isActive: Math.random() > 0.2 // 80% active
      }
    })
    groups.push(group)
    
    // Create Chat Channel for Group
    await prisma.chatChannel.create({
      data: {
        orgId: org.id,
        groupId: group.id,
        name: `${group.name} Chat`,
        description: `Discussion channel for ${group.name}`,
        type: 'group',
        isActive: true
      }
    })
  }
  
  console.log('✅ Groups created successfully')
  
  // Create Members (Legacy) and Group Memberships
  console.log('📝 Creating group memberships...')
  const twoYearsAgo = new Date()
  twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2)
  
  for (const user of users) {
    if (user.role === 'member') {
      // Create legacy member record
      const member = await prisma.member.create({
        data: {
          orgId: user.orgId!,
          userId: user.id,
          name: `${user.firstName} ${user.lastName}`,
          phone: user.phone,
          status: user.isActive ? 'active' : 'inactive',
          createdAt: randomDate(twoYearsAgo, new Date())
        }
      })
      
      // Add to random groups
      const numGroups = randomInt(1, 4)
      const selectedGroups = groups.sort(() => 0.5 - Math.random()).slice(0, numGroups)
      
      for (const group of selectedGroups) {
        await prisma.groupMembership.create({
          data: {
            groupId: group.id,
            memberId: member.id,
            joinedAt: randomDate(twoYearsAgo, new Date()),
            isActive: Math.random() > 0.1 // 90% active memberships
          }
        })
      }
    }
  }
  
  console.log('✅ Group memberships created successfully')
  
  // Create Contributions (2+ years of data)
  console.log('💰 Creating contributions (this may take a while)...')
  const contributions = []
  
  for (const group of groups) {
    const memberships = await prisma.groupMembership.findMany({
      where: { groupId: group.id, isActive: true }
    })
    
    if (memberships.length > 0) {
      // Create contributions for the past 2+ years
      const startDate = new Date(twoYearsAgo)
      const endDate = new Date()
      
      let currentDate = new Date(startDate)
      while (currentDate <= endDate) {
        // Weekly contributions
        for (const membership of memberships) {
          if (Math.random() > 0.1) { // 90% participation rate
            const member = await prisma.member.findUnique({
              where: { id: membership.memberId }
            })
            
            if (member) {
              const contribution = await prisma.contribution.create({
                data: {
                  groupId: group.id,
                  memberId: member.id,
                  amount: randomInt(1000, 20000),
                  date: new Date(currentDate),
                  createdAt: randomDate(currentDate, new Date(currentDate.getTime() + 24 * 60 * 60 * 1000))
                }
              })
              contributions.push(contribution)
            }
          }
        }
        
        // Move to next week
        currentDate.setDate(currentDate.getDate() + 7)
      }
    }
  }
  
  console.log(`✅ ${contributions.length} contributions created successfully`)
  
  // Create Transactions
  console.log('💳 Creating transactions...')
  const transactions = []
  
  for (let i = 0; i < 500; i++) {
    const user = randomChoice(users)
    const org = organizations.find(org => org.id === user.orgId)!
    
    const transaction = await prisma.transaction.create({
      data: {
        userId: user.id,
        orgId: org.id,
        amount: randomInt(5000, 100000),
        currency: 'NGN',
        type: randomChoice(['contribution', 'withdrawal', 'commission', 'fee']),
        status: randomChoice(['pending', 'completed', 'failed', 'refunded', 'cancelled']),
        reference: `TXN${Date.now()}${randomInt(1000, 9999)}`,
        description: randomChoice([
          'Monthly contribution payment',
          'Group savings deposit',
          'Withdrawal from savings',
          'Commission payment',
          'Platform fee',
          'Late payment fee'
        ]),
        paymentMethod: randomChoice(['card', 'bank_transfer', 'ussd', 'mobile_money']),
        provider: randomChoice(['paystack', 'flutterwave']),
        providerRef: `PROV${Date.now()}${randomInt(1000, 9999)}`,
        paidAt: randomDate(twoYearsAgo, new Date()),
        createdAt: randomDate(twoYearsAgo, new Date()),
        metadata: {
          channel: randomChoice(['web', 'mobile', 'api']),
          device: randomChoice(['desktop', 'mobile', 'tablet'])
        }
      }
    })
    transactions.push(transaction)
  }
  
  console.log(`✅ ${transactions.length} transactions created successfully`)
  
  // Create Agent Metrics
  console.log('📊 Creating agent metrics...')
  const agents = await prisma.agent.findMany()
  
  for (const agent of agents) {
    // Create monthly metrics for the past 2 years
    let currentDate = new Date(twoYearsAgo)
    while (currentDate <= new Date()) {
      await prisma.agentMetric.create({
        data: {
          agentId: agent.id,
          metricType: 'members_recruited',
          value: randomInt(1, 10),
          period: 'monthly',
          recordedAt: new Date(currentDate)
        }
      })
      
      await prisma.agentMetric.create({
        data: {
          agentId: agent.id,
          metricType: 'groups_formed',
          value: randomInt(0, 3),
          period: 'monthly',
          recordedAt: new Date(currentDate)
        }
      })
      
      await prisma.agentMetric.create({
        data: {
          agentId: agent.id,
          metricType: 'commission_earned',
          value: randomInt(5000, 50000),
          period: 'monthly',
          recordedAt: new Date(currentDate)
        }
      })
      
      currentDate.setMonth(currentDate.getMonth() + 1)
    }
  }
  
  console.log('✅ Agent metrics created successfully')
  
  // Create Notifications
  console.log('🔔 Creating notifications...')
  const notificationTypes = ['email', 'sms', 'push', 'in_app'] as const
  
  for (let i = 0; i < 300; i++) {
    const user = randomChoice(users)
    const org = organizations.find(org => org.id === user.orgId)!
    const type = randomChoice(notificationTypes)
    
    await prisma.notification.create({
      data: {
        userId: user.id,
        orgId: org.id,
        type,
        title: randomChoice([
          'Contribution Reminder',
          'Payment Received',
          'Group Update',
          'New Member Joined',
          'Cycle Completed',
          'Withdrawal Processed',
          'KYC Status Update',
          'Commission Earned'
        ]),
        content: randomChoice([
          'Your contribution of ₦10,000 is due tomorrow',
          'Payment of ₦5,000 has been received successfully',
          'New member joined your savings group',
          'Your withdrawal request has been processed',
          'Your KYC verification has been completed',
          'You have earned ₦2,500 in commission this month'
        ]),
        isRead: Math.random() > 0.3, // 70% read rate
        createdAt: randomDate(twoYearsAgo, new Date()),
        metadata: {
          priority: randomChoice(['low', 'medium', 'high']),
          category: randomChoice(['payment', 'group', 'system', 'marketing'])
        }
      }
    })
  }
  
  console.log('✅ Notifications created successfully')
  
  // Create User Activities
  console.log('📱 Creating user activities...')
  const activities = ['login', 'logout', 'created_group', 'made_contribution', 'joined_group', 'updated_profile']
  
  for (const user of users) {
    // Create 10-50 activities per user
    const numActivities = randomInt(10, 50)
    for (let i = 0; i < numActivities; i++) {
      await prisma.userActivity.create({
        data: {
          userId: user.id,
          action: randomChoice(activities),
          ipAddress: `${randomInt(1, 255)}.${randomInt(1, 255)}.${randomInt(1, 255)}.${randomInt(1, 255)}`,
          userAgent: randomChoice([
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
            'Mozilla/5.0 (iPhone; CPU iPhone OS 14_6 like Mac OS X) AppleWebKit/605.1.15',
            'Mozilla/5.0 (Linux; Android 10; SM-G973F) AppleWebKit/537.36'
          ]),
          createdAt: randomDate(twoYearsAgo, new Date()),
          metadata: {
            device: randomChoice(['desktop', 'mobile', 'tablet']),
            location: randomChoice(['Lagos', 'Abuja', 'Ibadan', 'Port Harcourt', 'Kano'])
          }
        }
      })
    }
  }
  
  console.log('✅ User activities created successfully')
  
  // Create Chat Messages
  console.log('💬 Creating chat messages...')
  const channels = await prisma.chatChannel.findMany()
  
  for (const channel of channels) {
    const channelMembers = await prisma.groupMembership.findMany({
      where: { groupId: channel.groupId! }
    })
    
    if (channelMembers.length > 0) {
      // Create 20-100 messages per channel
      const numMessages = randomInt(20, 100)
      
      for (let i = 0; i < numMessages; i++) {
        const member = randomChoice(channelMembers)
        const user = await prisma.user.findFirst({
          where: { memberProfile: { id: member.memberId } }
        })
        
        if (user) {
          await prisma.chatMessage.create({
            data: {
              channelId: channel.id,
              userId: user.id,
              content: randomChoice([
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
              type: 'text',
              isEdited: Math.random() > 0.95, // 5% edited
              createdAt: randomDate(twoYearsAgo, new Date()),
              updatedAt: randomDate(twoYearsAgo, new Date())
            }
          })
        }
      }
    }
  }
  
  console.log('✅ Chat messages created successfully')
  
  console.log('🎉 Database seeding completed successfully!')
  console.log('📊 Summary:')
  console.log(`   - 1 Super Admin`)
  console.log(`   - ${organizations.length} Organizations`)
  console.log(`   - ${users.length} Users (including admins, agents, members)`)
  console.log(`   - ${groups.length} Groups`)
  console.log(`   - ${contributions.length} Contributions (2+ years of data)`)
  console.log(`   - ${transactions.length} Transactions`)
  console.log(`   - ${channels.length} Chat Channels`)
  console.log(`   - Agent metrics, notifications, activities, and chat messages created`)
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })