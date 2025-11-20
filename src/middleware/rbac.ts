import { Request, Response, NextFunction } from "express";
import { Role } from "../types";

function getRole(req: Request): Role {
  const r = (req.header("x-user-role") || "member").toLowerCase();
  if (r === "super_admin" || r === "org_admin" || r === "agent" || r === "member") return r as Role;
  return "member";
}

export function allow(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const role = getRole(req);
    if (!roles.includes(role)) return res.status(403).json({ error: "forbidden" });
    next();
  };
}

export function attachRole(req: Request, _res: Response, next: NextFunction) {
  (req as any).role = getRole(req);
  next();
}