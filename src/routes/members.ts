import { Router } from "express";
import { z } from "zod";
import { Store } from "../store";
import { allow } from "../middleware/rbac";

const createSchema = z.object({
  orgId: z.string().uuid(),
  name: z.string().min(2),
  phone: z.string().optional(),
  status: z.enum(["active", "inactive", "pending"]).default("active"),
});

export function memberRoutes(store: Store) {
  const r = Router();
  r.get("/", (req, res) => {
    const orgId = req.query.orgId as string | undefined;
    res.json(store.listMembers(orgId));
  });
  r.post("/", allow("org_admin", "agent"), (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const member = store.createMember(parsed.data);
    res.status(201).json(member);
  });
  return r;
}