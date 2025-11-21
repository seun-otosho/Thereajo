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

// Get all organizations (Super Admin only)
router.get('/', [
  authenticateToken,
  requireRole(['super_admin']),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('offset').optional().isInt({ min: 0 }).withMessage('Offset must be non-negative'),
  query('search').optional().isString().trim().isLength({ min: 1 }).withMessage('Search term is required'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const limit = Number(req.query.limit) || 50;
    const offset = Number(req.query.offset) || 0;
    const search = req.query.search as string;

    const where = search ? {
      OR: [
        { name: { contains: search, mode: 'insensitive' as const } },
        { description: { contains: search, mode: 'insensitive' as const } },
      ]
    } : {};

    const [organizations, total] = await Promise.all([
      prisma.organization.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              users: true,
              members: true,
              groups: true,
            }
          }
        }
      }),
      prisma.organization.count({ where })
    ]);

    res.json({
      organizations,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total,
      }
    });
  } catch (error) {
    console.error('Get organizations error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user's organization (for org admins and members)
router.get('/my-org', [
  authenticateToken,
], async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user?.orgId) {
      return res.status(404).json({ error: 'User is not associated with any organization' });
    }

    const organization = await prisma.organization.findUnique({
      where: { id: req.user.orgId },
      include: {
        _count: {
          select: {
            users: true,
            members: true,
            groups: true,
            agents: true,
          }
        },
        settings: true,
        paymentConfig: {
          select: {
            id: true,
            isActive: true,
            paystackPublicKey: true,
            flutterwavePublicKey: true,
          }
        }
      }
    });

    if (!organization) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    res.json({ organization });
  } catch (error) {
    console.error('Get user organization error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get organization by ID
router.get('/:id', [
  authenticateToken,
  param('id').isUUID().withMessage('Invalid organization ID'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    // Check if user has access to this organization
    if (req.user?.role !== 'super_admin' && req.user?.orgId !== id) {
      return res.status(403).json({ error: 'Access denied to this organization' });
    }

    const organization = await prisma.organization.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
            members: true,
            groups: true,
            agents: true,
          }
        },
        settings: true,
        paymentConfig: {
          select: {
            id: true,
            isActive: true,
            provider: true,
          }
        }
      }
    });

    if (!organization) {
      return res.status(404).json({ error: 'Organization not found' });
    }

    res.json({ organization });
  } catch (error) {
    console.error('Get organization error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new organization
router.post('/', [
  authenticateToken,
  requireRole(['super_admin']),
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Organization name must be between 2 and 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must not exceed 500 characters'),
  body('website').optional().isURL().withMessage('Website must be a valid URL'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const { name, description, website } = req.body;

    const organization = await prisma.organization.create({
      data: {
        name,
        description,
        website,
      },
      include: {
        settings: true,
      }
    });

    // Create default organization settings
    await prisma.organizationSetting.create({
      data: {
        orgId: organization.id,
      }
    });

    res.status(201).json({ organization });
  } catch (error) {
    console.error('Create organization error:', error);
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Organization with this name already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update organization
router.patch('/:id', [
  authenticateToken,
  param('id').isUUID().withMessage('Invalid organization ID'),
  body('name').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Organization name must be between 2 and 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must not exceed 500 characters'),
  body('website').optional().isURL().withMessage('Website must be a valid URL'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    // Check if user has access to update this organization
    if (req.user?.role !== 'super_admin' && req.user?.orgId !== id) {
      return res.status(403).json({ error: 'Access denied to update this organization' });
    }

    const { name, description, website, isActive } = req.body;

    const organization = await prisma.organization.update({
      where: { id },
      data: {
        name,
        description,
        website,
        isActive,
      },
      include: {
        _count: {
          select: {
            users: true,
            members: true,
            groups: true,
          }
        }
      }
    });

    res.json({ organization });
  } catch (error) {
    console.error('Update organization error:', error);
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Organization not found' });
    }
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Organization with this name already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete organization (Super Admin only)
router.delete('/:id', [
  authenticateToken,
  requireRole(['super_admin']),
  param('id').isUUID().withMessage('Invalid organization ID'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    // Check if organization has users
    const userCount = await prisma.user.count({
      where: { orgId: id }
    });

    if (userCount > 0) {
      return res.status(409).json({ error: 'Cannot delete organization with existing users' });
    }

    await prisma.organization.delete({
      where: { id }
    });

    res.status(204).send();
  } catch (error) {
    console.error('Delete organization error:', error);
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Organization not found' });
    }
    if (error.code === 'P2003') {
      return res.status(409).json({ error: 'Cannot delete organization with existing dependencies' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get organization statistics
router.get('/:id/stats', [
  authenticateToken,
  param('id').isUUID().withMessage('Invalid organization ID'),
], validateRequest, async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;

    // Check if user has access to this organization
    if (req.user?.role !== 'super_admin' && req.user?.orgId !== id) {
      return res.status(403).json({ error: 'Access denied to this organization' });
    }

    const [
      totalUsers,
      totalMembers,
      totalGroups,
      totalContributions,
      totalAmount,
      recentContributions,
      activeGroups,
      pendingKYC
    ] = await Promise.all([
      prisma.user.count({ where: { orgId: id } }),
      prisma.member.count({ where: { orgId: id } }),
      prisma.group.count({ where: { orgId: id } }),
      prisma.contribution.count({
        where: {
          group: { orgId: id }
        }
      }),
      prisma.contribution.aggregate({
        where: {
          group: { orgId: id }
        },
        _sum: {
          amount: true
        }
      }),
      prisma.contribution.findMany({
        where: {
          group: { orgId: id }
        },
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          member: true,
          group: true
        }
      }),
      prisma.group.count({
        where: {
          orgId: id,
          isActive: true
        }
      }),
      prisma.user.count({
        where: {
          orgId: id,
          kycStatus: 'pending'
        }
      })
    ]);

    res.json({
      stats: {
        totalUsers,
        totalMembers,
        totalGroups,
        totalContributions,
        totalAmount: totalAmount._sum.amount || 0,
        activeGroups,
        pendingKYC,
        recentContributions
      }
    });
  } catch (error) {
    console.error('Get organization stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export const orgRoutes = router;