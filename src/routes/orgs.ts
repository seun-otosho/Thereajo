import { Router } from "express";
import { z } from "zod";
import { Store } from "../store";
import { allow } from "../middleware/rbac";

const bodySchema = z.object({ name: z.string().min(2) });

export function orgRoutes(store: Store) {
  const r = Router();
  r.get("/", (_req, res) => {
    res.json(store.listOrgs());
  });
  r.post("/", allow("super_admin", "org_admin"), (req, res) => {
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const org = store.createOrg(parsed.data.name);
    res.status(201).json(org);
  });
  return r;
}