import { Router } from "express";
import { z } from "zod";
import { Store } from "../store";
import { allow } from "../middleware/rbac";

const createSchema = z.object({
  groupId: z.string().uuid(),
  memberId: z.string().uuid(),
  amount: z.number().positive(),
  date: z.string(),
});

export function contributionRoutes(store: any) {
  const r = Router();
  r.get("/", async (req, res) => {
    const groupId = req.query.groupId as string | undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const offset = req.query.offset ? Number(req.query.offset) : undefined;
    const rows = await store.listContributions(groupId, limit, offset);
    res.json(rows);
  });
  r.post("/", allow("org_admin", "agent"), async (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const c = await store.createContribution(parsed.data);
    res.status(201).json(c);
  });
  r.delete("/:id", allow("org_admin"), async (req, res) => {
    const ok = await store.deleteContribution(req.params.id);
    if (!ok) return res.status(404).json({ error: "not_found" });
    res.status(204).send();
  });
  return r;
}