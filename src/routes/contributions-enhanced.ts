import { Router } from "express";
import { body, param, query, validationResult } from "express-validator";
import { PrismaClient } from "@prisma/client";
import { authenticateToken, requireRole, requireOrgAccess } from "../middleware/auth";
import type { AuthenticatedRequest } from "../middleware/auth";

import { prisma } from "../db";


const router = Router();

// Validation schemas
const createContributionSchema = [
  body("groupId").isUUID().withMessage("Invalid group ID"),
  body("memberId").isUUID().withMessage("Invalid member ID"),
  body("amount").isInt({ min: 1 }).withMessage("Amount must be a positive integer"),
  body("date").isISO8601().withMessage("Date must be a valid ISO date"),
  body("description").optional().isString().isLength({ max: 200 }).withMessage("Description must be under 200 characters"),
];

const updateContributionSchema = [
  body("amount").optional().isInt({ min: 1 }).withMessage("Amount must be a positive integer"),
  body("date").optional().isISO8601().withMessage("Date must be a valid ISO date"),
  body("description").optional().isString().isLength({ max: 200 }).withMessage("Description must be under 200 characters"),
];

// Get all contributions with filtering and pagination
router.get("/",
  authenticateToken,
  requireOrgAccess,
  [
    query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be between 1-100"),
    query("groupId").optional().isUUID().withMessage("Invalid group ID"),
    query("memberId").optional().isUUID().withMessage("Invalid member ID"),
    query("startDate").optional().isISO8601().withMessage("Start date must be a valid ISO date"),
    query("endDate").optional().isISO8601().withMessage("End date must be a valid ISO date"),
    query("minAmount").optional().isInt({ min: 0 }).withMessage("Minimum amount must be a non-negative integer"),
    query("maxAmount").optional().isInt({ min: 0 }).withMessage("Maximum amount must be a non-negative integer"),
  ],
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { 
        page = 1, 
        limit = 10, 
        groupId, 
        memberId, 
        startDate, 
        endDate, 
        minAmount, 
        maxAmount 
      } = req.query;
      const orgId = req.user!.orgId!;

      const skip = (Number(page) - 1) * Number(limit);

      const where: any = {};
      
      // Filter by organization through group relationship
      if (groupId) {
        where.groupId = groupId;
      } else {
        // If no specific group, filter by organization
        where.group = { orgId };
      }
      
      if (memberId) {
        where.memberId = memberId;
      }
      
      if (startDate || endDate) {
        where.date = {};
        if (startDate) {
          where.date.gte = new Date(startDate as string);
        }
        if (endDate) {
          where.date.lte = new Date(endDate as string);
        }
      }
      
      if (minAmount !== undefined || maxAmount !== undefined) {
        where.amount = {};
        if (minAmount !== undefined) {
          where.amount.gte = Number(minAmount);
        }
        if (maxAmount !== undefined) {
          where.amount.lte = Number(maxAmount);
        }
      }

      const [contributions, total] = await Promise.all([
        prisma.contribution.findMany({
          where,
          skip,
          take: Number(limit),
          include: {
            group: {
              select: {
                id: true,
                name: true,
                cycleRule: true,
              },
            },
            member: {
              select: {
                id: true,
                name: true,
                phone: true,
                user: {
                  select: {
                    id: true,
                    email: true,
                    firstName: true,
                    lastName: true,
                  },
                },
              },
            },
          },
          orderBy: { date: "desc" },
        }),
        prisma.contribution.count({ where }),
      ]);

      // Calculate summary statistics
      const summary = await prisma.contribution.aggregate({
        where,
        _sum: { amount: true },
        _avg: { amount: true },
        _count: true,
      });

      res.json({
        contributions,
        summary: {
          totalAmount: summary._sum.amount || 0,
          averageAmount: summary._avg.amount || 0,
          totalCount: summary._count,
        },
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit)),
        },
      });
    } catch (error) {
      console.error("Error fetching contributions:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Get a specific contribution
router.get("/:id",
  authenticateToken,
  requireOrgAccess,
  [
    param("id").isUUID().withMessage("Invalid contribution ID"),
  ],
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const orgId = req.user!.orgId!;

      const contribution = await prisma.contribution.findFirst({
        where: { 
          id,
          group: { orgId } // Ensure contribution belongs to user's organization
        },
        include: {
          group: {
            select: {
              id: true,
              name: true,
              cycleRule: true,
            },
          },
          member: {
            select: {
              id: true,
              name: true,
              phone: true,
              user: {
                select: {
                  id: true,
                  email: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
      });

      if (!contribution) {
        return res.status(404).json({ error: "Contribution not found" });
      }

      res.json({ contribution });
    } catch (error) {
      console.error("Error fetching contribution:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Create a new contribution
router.post("/",
  authenticateToken,
  requireRole(['org_admin', 'agent']),
  requireOrgAccess,
  createContributionSchema,
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { groupId, memberId, amount, date, description } = req.body;
      const orgId = req.user!.orgId!;

      // Verify group exists and belongs to organization
      const group = await prisma.group.findFirst({
        where: { id: groupId, orgId },
      });

      if (!group) {
        return res.status(404).json({ error: "Group not found" });
      }

      // Verify member exists and belongs to organization
      const member = await prisma.member.findFirst({
        where: { id: memberId, orgId },
      });

      if (!member) {
        return res.status(404).json({ error: "Member not found" });
      }

      // Verify member is part of the group
      const membership = await prisma.groupMembership.findUnique({
        where: { groupId_memberId: { groupId, memberId } },
      });

      if (!membership) {
        return res.status(400).json({ error: "Member is not part of this group" });
      }

      const contribution = await prisma.contribution.create({
        data: {
          groupId,
          memberId,
          amount,
          date: new Date(date),
          description,
        },
        include: {
          group: {
            select: {
              id: true,
              name: true,
              cycleRule: true,
            },
          },
          member: {
            select: {
              id: true,
              name: true,
              phone: true,
              user: {
                select: {
                  id: true,
                  email: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
      });

      // Log activity
      await prisma.userActivity.create({
        data: {
          userId: req.user!.id,
          action: "created_contribution",
          metadata: { 
            contributionId: contribution.id, 
            groupId, 
            memberId, 
            amount,
            memberName: member.name,
            groupName: group.name
          },
          ipAddress: req.ip,
          userAgent: req.get("User-Agent"),
        },
      });

      res.status(201).json(contribution);
    } catch (error) {
      console.error("Error creating contribution:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Update a contribution
router.patch("/:id",
  authenticateToken,
  requireRole(['org_admin', 'agent']),
  requireOrgAccess,
  [
    param("id").isUUID().withMessage("Invalid contribution ID"),
    ...updateContributionSchema,
  ],
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const orgId = req.user!.orgId!;
      const updateData = req.body;

      // Check if contribution exists and belongs to organization
      const existingContribution = await prisma.contribution.findFirst({
        where: { 
          id,
          group: { orgId } // Ensure contribution belongs to user's organization
        },
        include: {
          group: {
            select: { name: true },
          },
          member: {
            select: { name: true },
          },
        },
      });

      if (!existingContribution) {
        return res.status(404).json({ error: "Contribution not found" });
      }

      // Convert date string to Date object if provided
      if (updateData.date) {
        updateData.date = new Date(updateData.date);
      }

      const contribution = await prisma.contribution.update({
        where: { id },
        data: updateData,
        include: {
          group: {
            select: {
              id: true,
              name: true,
              cycleRule: true,
            },
          },
          member: {
            select: {
              id: true,
              name: true,
              phone: true,
              user: {
                select: {
                  id: true,
                  email: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
      });

      // Log activity
      await prisma.userActivity.create({
        data: {
          userId: req.user!.id,
          action: "updated_contribution",
          metadata: { 
            contributionId: contribution.id, 
            groupId: contribution.groupId, 
            memberId: contribution.memberId, 
            amount: contribution.amount,
            memberName: existingContribution.member.name,
            groupName: existingContribution.group.name
          },
          ipAddress: req.ip,
          userAgent: req.get("User-Agent"),
        },
      });

      res.json({ contribution });
    } catch (error) {
      console.error("Error updating contribution:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Delete a contribution
router.delete("/:id",
  authenticateToken,
  requireRole("org_admin"),
  requireOrgAccess,
  [
    param("id").isUUID().withMessage("Invalid contribution ID"),
  ],
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const orgId = req.user!.orgId!;

      // Check if contribution exists and belongs to organization
      const existingContribution = await prisma.contribution.findFirst({
        where: { 
          id,
          group: { orgId } // Ensure contribution belongs to user's organization
        },
        include: {
          group: {
            select: { name: true },
          },
          member: {
            select: { name: true },
          },
        },
      });

      if (!existingContribution) {
        return res.status(404).json({ error: "Contribution not found" });
      }

      await prisma.contribution.delete({
        where: { id },
      });

      // Log activity
      await prisma.userActivity.create({
        data: {
          userId: req.user!.id,
          action: "deleted_contribution",
          metadata: { 
            contributionId: id, 
            groupId: existingContribution.groupId, 
            memberId: existingContribution.memberId, 
            amount: existingContribution.amount,
            memberName: existingContribution.member.name,
            groupName: existingContribution.group.name
          },
          ipAddress: req.ip,
          userAgent: req.get("User-Agent"),
        },
      });

      res.status(204).send();
    } catch (error) {
      console.error("Error deleting contribution:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Get contribution statistics for a group
router.get("/group/:groupId/stats",
  authenticateToken,
  requireOrgAccess,
  [
    param("groupId").isUUID().withMessage("Invalid group ID"),
    query("startDate").optional().isISO8601().withMessage("Start date must be a valid ISO date"),
    query("endDate").optional().isISO8601().withMessage("End date must be a valid ISO date"),
  ],
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { groupId } = req.params;
      const { startDate, endDate } = req.query;
      const orgId = req.user!.orgId!;

      // Verify group exists and belongs to organization
      const group = await prisma.group.findFirst({
        where: { id: groupId, orgId },
      });

      if (!group) {
        return res.status(404).json({ error: "Group not found" });
      }

      const where: any = { groupId };
      
      if (startDate || endDate) {
        where.date = {};
        if (startDate) {
          where.date.gte = new Date(startDate as string);
        }
        if (endDate) {
          where.date.lte = new Date(endDate as string);
        }
      }

      // Get overall statistics
      const overallStats = await prisma.contribution.aggregate({
        where,
        _sum: { amount: true },
        _avg: { amount: true },
        _count: true,
        _min: { date: true },
        _max: { date: true },
      });

      // Get member-wise statistics
      const memberStats = await prisma.contribution.groupBy({
        by: ["memberId"],
        where,
        _sum: { amount: true },
        _avg: { amount: true },
        _count: true,
      });

      // Get member details for the statistics
      const memberIds = memberStats.map(stat => stat.memberId);
      const members = await prisma.member.findMany({
        where: { id: { in: memberIds } },
        select: {
          id: true,
          name: true,
          phone: true,
        },
      });

      const memberStatsWithDetails = memberStats.map(stat => {
        const member = members.find(m => m.id === stat.memberId);
        return {
          memberId: stat.memberId,
          memberName: member?.name || "Unknown",
          memberPhone: member?.phone,
          totalContributions: stat._sum.amount || 0,
          averageContribution: stat._avg.amount || 0,
          contributionCount: stat._count,
        };
      });

      res.json({
        groupId,
        overallStats: {
          totalAmount: overallStats._sum.amount || 0,
          averageAmount: overallStats._avg.amount || 0,
          totalCount: overallStats._count,
          dateRange: {
            start: overallStats._min.date,
            end: overallStats._max.date,
          },
        },
        memberStats: memberStatsWithDetails,
      });
    } catch (error) {
      console.error("Error fetching contribution statistics:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

export { router as contributionsEnhancedRouter };