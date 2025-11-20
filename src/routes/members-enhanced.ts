import express from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { prisma } from '../db';
import { authenticateToken, requireRole, requireSameOrg, type AuthenticatedRequest } from '../middleware/auth';

const router = express.Router();

// Validation middleware
const validateRequest = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  next();
};

// Get all members with filtering and pagination
router.get('/', [
  authenticateToken,
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative'),
  query('search').optional().isString().trim().isLength({ min: 1 }).withMessage('Search term is required'),
  query('status').optional().isIn(['active', 'inactive', 'pending']).withMessage('Invalid status'),
  query('orgId').optional().isUUID().withMessage('Invalid organization ID'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const limit = Number(req.query.limit) || 50;
    const offset = Number(req.query.offset) || 0;
    const search = req.query.search as string;
    const status = req.query.status as string;
    const orgId = req.query.orgId as string;

    // Build where clause based on user role and filters
    let where: any = {};

    // Role-based filtering
    if (req.user?.role === 'super_admin') {
      // Super admin can see all members
      if (orgId) {
        where.orgId = orgId;
      }
    } else if (req.user?.role === 'org_admin' || req.user?.role === 'agent' || req.user?.role === 'member') {
      // Org users can only see members in their organization
      if (!req.user.orgId) {
        return res.status(403).json({ error: 'User is not associated with any organization' });
      }
      where.orgId = req.user.orgId;
    }

    // Apply additional filters
    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' as const } },
        { phone: { contains: search, mode: 'insensitive' as const } },
      ];
    }

    const [members, total] = await Promise.all([
      prisma.member.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        include: {
          org: {
            select: {
              id: true,
              name: true,
            }
          },
          user: {
            select: {
              id: true,
              email: true,
              firstName: true,
              lastName: true,
              kycStatus: true,
            }
          },
          _count: {
            select: {
              groups: true,
              memberships: true,
            }
          }
        }
      }),
      prisma.member.count({ where })
    ]);

    res.json({
      members,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total,
      }
    });
  } catch (error) {
    console.error('Get members error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get member by ID
router.get('/:id', [
  authenticateToken,
  param('id').isUUID().withMessage('Invalid member ID'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    const member = await prisma.member.findUnique({
      where: { id },
      include: {
        org: {
          select: {
            id: true,
            name: true,
          }
        },
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            kycStatus: true,
            phone: true,
          }
        },
        memberships: {
          include: {
            group: {
              select: {
                id: true,
                name: true,
                cycleRule: true,
              }
            }
          }
        },
        _count: {
          select: {
            groups: true,
            memberships: true,
          }
        }
      }
    });

    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    // Check if user has access to this member
    if (req.user?.role !== 'super_admin' && req.user?.orgId !== member.orgId) {
      return res.status(403).json({ error: 'Access denied to this member' });
    }

    res.json({ member });
  } catch (error) {
    console.error('Get member error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new member
router.post('/', [
  authenticateToken,
  requireRole(['super_admin', 'org_admin', 'agent']),
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  body('phone').optional().isMobilePhone('any').withMessage('Invalid phone number'),
  body('orgId').isUUID().withMessage('Organization ID is required'),
  body('userId').optional().isUUID().withMessage('Invalid user ID'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const { name, phone, orgId, userId } = req.body;

    // Check if user has access to create members in this organization
    if (req.user?.role !== 'super_admin' && req.user?.orgId !== orgId) {
      return res.status(403).json({ error: 'Access denied to create members in this organization' });
    }

    // Check if organization exists
    const organization = await prisma.organization.findUnique({
      where: { id: orgId }
    });

    if (!organization) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    // If userId is provided, check if user exists and belongs to the same org
    if (userId) {
      const user = await prisma.user.findUnique({
        where: { id: userId }
      });

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      if (user.orgId !== orgId) {
        return res.status(400).json({ error: 'User does not belong to the specified organization' });
      }
    }

    const member = await prisma.member.create({
      data: {
        name,
        phone,
        orgId,
        userId,
      },
      include: {
        org: {
          select: {
            id: true,
            name: true,
          }
        },
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          }
        }
      }
    });

    res.status(201).json({ member });
  } catch (error) {
    console.error('Create member error:', error);
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Member with this phone number already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update member
router.patch('/:id', [
  authenticateToken,
  param('id').isUUID().withMessage('Invalid member ID'),
  body('name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  body('phone').optional().isMobilePhone('any').withMessage('Invalid phone number'),
  body('status').optional().isIn(['active', 'inactive', 'pending']).withMessage('Invalid status'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const { name, phone, status } = req.body;

    // Get existing member to check organization
    const existingMember = await prisma.member.findUnique({
      where: { id },
      select: { orgId: true }
    });

    if (!existingMember) {
      return res.status(404).json({ error: 'Member not found' });
    }

    // Check if user has access to update this member
    if (req.user?.role !== 'super_admin' && req.user?.orgId !== existingMember.orgId) {
      return res.status(403).json({ error: 'Access denied to update this member' });
    }

    const member = await prisma.member.update({
      where: { id },
      data: {
        name,
        phone,
        status,
      },
      include: {
        org: {
          select: {
            id: true,
            name: true,
          }
        },
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          }
        }
      }
    });

    res.json({ member });
  } catch (error) {
    console.error('Update member error:', error);
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Member not found' });
    }
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Member with this phone number already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete member
router.delete('/:id', [
  authenticateToken,
  requireRole(['super_admin', 'org_admin']),
  param('id').isUUID().withMessage('Invalid member ID'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    // Get existing member to check organization
    const existingMember = await prisma.member.findUnique({
      where: { id },
      select: { orgId: true }
    });

    if (!existingMember) {
      return res.status(404).json({ error: 'Member not found' });
    }

    // Check if user has access to delete this member
    if (req.user?.role !== 'super_admin' && req.user?.orgId !== existingMember.orgId) {
      return res.status(403).json({ error: 'Access denied to delete this member' });
    }

    // Check if member has contributions
    const contributionCount = await prisma.contribution.count({
      where: { memberId: id }
    });

    if (contributionCount > 0) {
      return res.status(409).json({ error: 'Cannot delete member with existing contributions' });
    }

    await prisma.member.delete({
      where: { id }
    });

    res.status(204).send();
  } catch (error) {
    console.error('Delete member error:', error);
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Member not found' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get member contributions
router.get('/:id/contributions', [
  authenticateToken,
  param('id').isUUID().withMessage('Invalid member ID'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const limit = Number(req.query.limit) || 50;
    const offset = Number(req.query.offset) || 0;

    // Get member to check organization
    const member = await prisma.member.findUnique({
      where: { id },
      select: { orgId: true }
    });

    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    // Check if user has access to this member
    if (req.user?.role !== 'super_admin' && req.user?.orgId !== member.orgId) {
      return res.status(403).json({ error: 'Access denied to this member' });
    }

    const [contributions, total] = await Promise.all([
      prisma.contribution.findMany({
        where: { memberId: id },
        take: limit,
        skip: offset,
        orderBy: { date: 'desc' },
        include: {
          group: {
            select: {
              id: true,
              name: true,
              cycleRule: true,
            }
          }
        }
      }),
      prisma.contribution.count({ where: { memberId: id } })
    ]);

    // Calculate total contribution amount
    const totalAmount = await prisma.contribution.aggregate({
      where: { memberId: id },
      _sum: {
        amount: true
      }
    });

    res.json({
      contributions,
      totalAmount: totalAmount._sum.amount || 0,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total,
      }
    });
  } catch (error) {
    console.error('Get member contributions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export const memberRoutes = router;