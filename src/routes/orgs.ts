import { Router } from "express";
import { z } from "zod";
import { Store } from "../store";
import { allow } from "../middleware/rbac";

const bodySchema = z.object({ name: z.string().min(2) });

export function orgRoutes(store: any) {
  const r = Router();
  r.get("/", async (req, res) => {
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const offset = req.query.offset ? Number(req.query.offset) : undefined;
    const rows = await store.listOrgs(limit, offset);
    res.json(rows);
  });
  r.post("/", allow("super_admin", "org_admin"), async (req, res) => {
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const org = await store.createOrg(parsed.data.name);
    res.status(201).json(org);
  });
  r.put("/:id", allow("super_admin", "org_admin"), async (req, res) => {
    const id = req.params.id;
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const org = await store.updateOrg(id, parsed.data.name);
    if (!org) return res.status(404).json({ error: "not_found" });
    res.json(org);
  });
  r.delete("/:id", allow("super_admin", "org_admin"), async (req, res) => {
    const ok = await store.deleteOrg(req.params.id);
    if (!ok) return res.status(404).json({ error: "not_found" });
    res.status(204).send();
  });
  return r;
}