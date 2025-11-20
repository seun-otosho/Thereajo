import { Router } from "express";
import { z } from "zod";
import { Store } from "../store";
import { allow } from "../middleware/rbac";

const createSchema = z.object({
  orgId: z.string().uuid(),
  name: z.string().min(2),
  cycleRule: z.string().optional(),
});

export function groupRoutes(store: any) {
  const r = Router();
  r.get("/", async (req, res) => {
    const orgId = req.query.orgId as string | undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const offset = req.query.offset ? Number(req.query.offset) : undefined;
    const rows = await store.listGroups(orgId, limit, offset);
    res.json(rows);
  });
  r.post("/", allow("org_admin"), async (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const g = await store.createGroup(parsed.data);
    res.status(201).json(g);
  });
  r.patch("/:id", allow("org_admin"), async (req, res) => {
    const parsed = createSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const updated = await store.updateGroup(req.params.id, parsed.data);
    if (!updated) return res.status(404).json({ error: "not_found" });
    res.json(updated);
  });
  r.delete("/:id", allow("org_admin"), async (req, res) => {
    const ok = await store.deleteGroup(req.params.id);
    if (!ok) return res.status(404).json({ error: "not_found" });
    res.status(204).send();
  });
  return r;
}