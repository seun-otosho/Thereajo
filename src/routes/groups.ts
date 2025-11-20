import { Router } from "express";
import { z } from "zod";
import { Store } from "../store";
import { allow } from "../middleware/rbac";

const createSchema = z.object({
  orgId: z.string().uuid(),
  name: z.string().min(2),
  cycleRule: z.string().optional(),
});

export function groupRoutes(store: Store) {
  const r = Router();
  r.get("/", (req, res) => {
    const orgId = req.query.orgId as string | undefined;
    res.json(store.listGroups(orgId));
  });
  r.post("/", allow("org_admin"), (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const g = store.createGroup(parsed.data);
    res.status(201).json(g);
  });
  return r;
}