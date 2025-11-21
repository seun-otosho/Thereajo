import { Router } from "express";
import { body, param, query, validationResult } from "express-validator";
import { PrismaClient } from "@prisma/client";
import { authenticateToken, requireRole, requireOrgAccess } from "../middleware/auth";
import type { AuthenticatedRequest } from "../middleware/auth";

import { prisma } from "../db";


const router = Router();

// Validation schemas
const createGroupSchema = [
  body("name").isString().isLength({ min: 2, max: 100 }).withMessage("Group name must be 2-100 characters"),
  body("description").optional().isString().isLength({ max: 500 }).withMessage("Description must be under 500 characters"),
  body("cycleRule").optional().isString().isIn(["weekly-rotation", "monthly-rotation", "bi-weekly-rotation"]).withMessage("Invalid cycle rule"),
  body("targetAmount").optional().isInt({ min: 100 }).withMessage("Target amount must be at least 100"),
  body("maxMembers").optional().isInt({ min: 2, max: 50 }).withMessage("Max members must be between 2-50"),
];

const updateGroupSchema = [
  body("name").optional().isString().isLength({ min: 2, max: 100 }).withMessage("Group name must be 2-100 characters"),
  body("description").optional().isString().isLength({ max: 500 }).withMessage("Description must be under 500 characters"),
  body("cycleRule").optional().isString().isIn(["weekly-rotation", "monthly-rotation", "bi-weekly-rotation"]).withMessage("Invalid cycle rule"),
  body("targetAmount").optional().isInt({ min: 100 }).withMessage("Target amount must be at least 100"),
  body("maxMembers").optional().isInt({ min: 2, max: 50 }).withMessage("Max members must be between 2-50"),
  body("isActive").optional().isBoolean().withMessage("isActive must be a boolean"),
];

// Get all groups for an organization
router.get("/",
  authenticateToken,
  requireOrgAccess,
  [
    query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be between 1-100"),
    query("search").optional().isString().isLength({ max: 100 }).withMessage("Search term must be under 100 characters"),
    query("isActive").optional().isBoolean().withMessage("isActive must be a boolean"),
  ],
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { page = 1, limit = 10, search, isActive } = req.query;
      const orgId = req.user!.orgId!;

      const skip = (Number(page) - 1) * Number(limit);

      const where: any = { orgId };
      if (search) {
        where.OR = [
          { name: { contains: search as string, mode: "insensitive" } },
          { description: { contains: search as string, mode: "insensitive" } },
        ];
      }
      if (isActive !== undefined) {
        where.isActive = isActive === "true";
      }

      const [groups, total] = await Promise.all([
        prisma.group.findMany({
          where,
          skip,
          take: Number(limit),
          include: {
            _count: {
              select: {
                memberships: true,
                contributions: true,
              },
            },
            contributions: {
              select: {
                amount: true,
                date: true,
              },
              orderBy: { date: "desc" },
              take: 5,
            },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.group.count({ where }),
      ]);

      res.json({
        groups,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit)),
        },
      });
    } catch (error) {
      console.error("Error fetching groups:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Get a specific group with detailed information
router.get("/:id",
  authenticateToken,
  requireOrgAccess,
  [
    param("id").isUUID().withMessage("Invalid group ID"),
  ],
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const orgId = req.user!.orgId!;

      const group = await prisma.group.findFirst({
        where: { id, orgId },
        include: {
          memberships: {
            include: {
              member: {
                select: {
                  id: true,
                  name: true,
                  phone: true,
                  status: true,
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
          },
          contributions: {
            include: {
              member: {
                select: {
                  name: true,
                  phone: true,
                },
              },
            },
            orderBy: { date: "desc" },
          },
          invitations: {
            orderBy: { createdAt: "desc" },
          },
          chatChannel: {
            select: {
              id: true,
              name: true,
              isActive: true,
            },
          },
          _count: {
            select: {
              memberships: true,
              contributions: true,
              invitations: true,
            },
          },
        },
      });

      if (!group) {
        return res.status(404).json({ error: "Group not found" });
      }

      // Calculate group statistics
      const totalContributions = group.contributions.reduce((sum, contrib) => sum + contrib.amount, 0);
      const averageContribution = group.contributions.length > 0 ? totalContributions / group.contributions.length : 0;

      res.json({
        ...group,
        stats: {
          totalContributions,
          averageContribution,
          totalMembers: group._count.memberships,
          totalInvitations: group._count.invitations,
        },
      });
    } catch (error) {
      console.error("Error fetching group:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Create a new group
router.post("/",
  authenticateToken,
  requireRole(['org_admin', 'agent']),
  requireOrgAccess,
  createGroupSchema,
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { name, description, cycleRule, targetAmount, maxMembers } = req.body;
      const orgId = req.user!.orgId!;

      // Check if group name already exists in organization
      const existingGroup = await prisma.group.findFirst({
        where: { name, orgId },
      });

      if (existingGroup) {
        return res.status(409).json({ error: "Group name already exists in this organization" });
      }

      const group = await prisma.group.create({
        data: {
          name,
          description,
          cycleRule,
          targetAmount,
          maxMembers,
          orgId,
        },
        include: {
          _count: {
            select: {
              memberships: true,
              contributions: true,
            },
          },
        },
      });

      // Create chat channel for the group
      await prisma.chatChannel.create({
        data: {
          orgId,
          groupId: group.id,
          name: `${group.name} Chat`,
          description: `General chat for ${group.name}`,
          type: "group",
        },
      });

      // Log activity
      await prisma.userActivity.create({
        data: {
          userId: req.user!.id,
          action: "created_group",
          metadata: { groupId: group.id, groupName: group.name },
          ipAddress: req.ip,
          userAgent: req.get("User-Agent"),
        },
      });

      res.status(201).json({ group });
    } catch (error) {
      console.error("Error creating group:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Update a group
router.patch("/:id",
  authenticateToken,
  requireRole(['org_admin', 'agent']),
  requireOrgAccess,
  [
    param("id").isUUID().withMessage("Invalid group ID"),
    ...updateGroupSchema,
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

      // Check if group exists and belongs to organization
      const existingGroup = await prisma.group.findFirst({
        where: { id, orgId },
      });

      if (!existingGroup) {
        return res.status(404).json({ error: "Group not found" });
      }

      // If name is being updated, check for duplicates
      if (updateData.name) {
        const duplicateGroup = await prisma.group.findFirst({
          where: {
            name: updateData.name,
            orgId,
            NOT: { id },
          },
        });

        if (duplicateGroup) {
          return res.status(409).json({ error: "Group name already exists in this organization" });
        }
      }

      const group = await prisma.group.update({
        where: { id },
        data: updateData,
        include: {
          _count: {
            select: {
              memberships: true,
              contributions: true,
            },
          },
        },
      });

      // Log activity
      await prisma.userActivity.create({
        data: {
          userId: req.user!.id,
          action: "updated_group",
          metadata: { groupId: group.id, groupName: group.name },
          ipAddress: req.ip,
          userAgent: req.get("User-Agent"),
        },
      });

      res.json({ group });
    } catch (error) {
      console.error("Error updating group:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Delete a group
router.delete("/:id",
  authenticateToken,
  requireRole("org_admin"),
  requireOrgAccess,
  [
    param("id").isUUID().withMessage("Invalid group ID"),
  ],
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const orgId = req.user!.orgId!;

      // Check if group exists and belongs to organization
      const existingGroup = await prisma.group.findFirst({
        where: { id, orgId },
      });

      if (!existingGroup) {
        return res.status(404).json({ error: "Group not found" });
      }

      // Delete group (cascade will handle related data)
      await prisma.group.delete({
        where: { id },
      });

      // Log activity
      await prisma.userActivity.create({
        data: {
          userId: req.user!.id,
          action: "deleted_group",
          metadata: { groupId: id, groupName: existingGroup.name },
          ipAddress: req.ip,
          userAgent: req.get("User-Agent"),
        },
      });

      res.status(204).send();
    } catch (error) {
      console.error("Error deleting group:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Get group members
router.get("/:id/members",
  authenticateToken,
  requireOrgAccess,
  [
    param("id").isUUID().withMessage("Invalid group ID"),
    query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be between 1-100"),
  ],
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const { page = 1, limit = 10 } = req.query;
      const orgId = req.user!.orgId!;

      const skip = (Number(page) - 1) * Number(limit);

      // Verify group exists and belongs to organization
      const group = await prisma.group.findFirst({
        where: { id, orgId },
      });

      if (!group) {
        return res.status(404).json({ error: "Group not found" });
      }

      const [memberships, total] = await Promise.all([
        prisma.groupMembership.findMany({
          where: { groupId: id },
          skip,
          take: Number(limit),
          include: {
            member: {
              select: {
                id: true,
                name: true,
                phone: true,
                status: true,
                user: {
                  select: {
                    id: true,
                    email: true,
                    firstName: true,
                    lastName: true,
                  },
                },
                _count: {
                  select: {
                    groups: true,
                  },
                },
              },
            },
          },
          orderBy: { joinedAt: "desc" },
        }),
        prisma.groupMembership.count({
          where: { groupId: id },
        }),
      ]);

      res.json({
        members: memberships,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / Number(limit)),
        },
      });
    } catch (error) {
      console.error("Error fetching group members:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Add member to group
router.post("/:id/members",
  authenticateToken,
  requireRole(['org_admin', 'agent']),
  requireOrgAccess,
  [
    param("id").isUUID().withMessage("Invalid group ID"),
    body("memberId").isUUID().withMessage("Invalid member ID"),
  ],
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id } = req.params;
      const { memberId } = req.body;
      const orgId = req.user!.orgId!;

      // Verify group exists and belongs to organization
      const group = await prisma.group.findFirst({
        where: { id, orgId },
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

      // Check if member is already in the group
      const existingMembership = await prisma.groupMembership.findUnique({
        where: { groupId_memberId: { groupId: id, memberId } },
      });

      if (existingMembership) {
        return res.status(409).json({ error: "Member is already in this group" });
      }

      // Check max members limit
      if (group.maxMembers) {
        const currentMemberCount = await prisma.groupMembership.count({
          where: { groupId: id },
        });

        if (currentMemberCount >= group.maxMembers) {
          return res.status(400).json({ error: "Group has reached maximum member limit" });
        }
      }

      const membership = await prisma.groupMembership.create({
        data: {
          groupId: id,
          memberId,
        },
        include: {
          member: {
            select: {
              id: true,
              name: true,
              phone: true,
              status: true,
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
          action: "added_member_to_group",
          metadata: { groupId: id, memberId, groupName: group.name, memberName: member.name },
          ipAddress: req.ip,
          userAgent: req.get("User-Agent"),
        },
      });

      res.status(201).json(membership);
    } catch (error) {
      console.error("Error adding member to group:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

// Remove member from group
router.delete("/:id/members/:memberId",
  authenticateToken,
  requireRole(['org_admin', 'agent']),
  requireOrgAccess,
  [
    param("id").isUUID().withMessage("Invalid group ID"),
    param("memberId").isUUID().withMessage("Invalid member ID"),
  ],
  async (req: AuthenticatedRequest, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { id, memberId } = req.params;
      const orgId = req.user!.orgId!;

      // Verify group exists and belongs to organization
      const group = await prisma.group.findFirst({
        where: { id, orgId },
      });

      if (!group) {
        return res.status(404).json({ error: "Group not found" });
      }

      // Check if membership exists
      const membership = await prisma.groupMembership.findUnique({
        where: { groupId_memberId: { groupId: id, memberId } },
        include: {
          member: {
            select: { name: true },
          },
        },
      });

      if (!membership) {
        return res.status(404).json({ error: "Member not found in this group" });
      }

      await prisma.groupMembership.delete({
        where: { groupId_memberId: { groupId: id, memberId } },
      });

      // Log activity
      await prisma.userActivity.create({
        data: {
          userId: req.user!.id,
          action: "removed_member_from_group",
          metadata: { groupId: id, memberId, groupName: group.name, memberName: membership.member.name },
          ipAddress: req.ip,
          userAgent: req.get("User-Agent"),
        },
      });

      res.status(204).send();
    } catch (error) {
      console.error("Error removing member from group:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  }
);

export { router as groupsEnhancedRouter };