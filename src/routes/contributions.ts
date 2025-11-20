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

export function contributionRoutes(store: Store) {
  const r = Router();
  r.get("/", (req, res) => {
    const groupId = req.query.groupId as string | undefined;
    res.json(store.listContributions(groupId));
  });
  r.post("/", allow("org_admin", "agent"), (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const c = store.createContribution(parsed.data);
    res.status(201).json(c);
  });
  return r;
}