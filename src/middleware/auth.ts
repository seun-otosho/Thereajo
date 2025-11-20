import { Request, Response, NextFunction } from 'express';
import { AuthService, JWTPayload } from '../utils/auth';
import { prisma } from '../db';

export interface AuthenticatedRequest extends Request {
  user?: JWTPayload & {
    id: string;
    orgId?: string;
  };
}

export async function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    const token = AuthService.extractTokenFromHeader(authHeader);

    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }

    const payload = AuthService.verifyToken(token);
    
    // Verify user still exists and is active
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, email: true, role: true, orgId: true, isActive: true }
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'User account not found or inactive' });
    }

    req.user = {
      id: user.id,
      userId: user.id,
      email: user.email,
      role: user.role,
      orgId: user.orgId || undefined
    };

    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireRole(roles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
}

export function requireOrgAccess(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  // Super admins can access all organizations
  if (req.user.role === 'super_admin') {
    return next();
  }

  // Check if user has orgId
  if (!req.user.orgId) {
    return res.status(403).json({ error: 'Organization access required' });
  }

  next();
}

export function requireSameOrg(paramName: string = 'orgId') {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    // Super admins can access all organizations
    if (req.user.role === 'super_admin') {
      return next();
    }

    const targetOrgId = req.params[paramName] || req.body.orgId || req.query.orgId;
    
    if (!targetOrgId) {
      return res.status(400).json({ error: 'Organization ID required' });
    }

    if (req.user.orgId !== targetOrgId) {
      return res.status(403).json({ error: 'Access denied to this organization' });
    }

    next();
  };
}

// Legacy RBAC middleware for backward compatibility
export function allow(...roles: string[]) {
  return requireRole(roles);
}