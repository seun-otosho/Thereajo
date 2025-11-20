import "dotenv/config";
import express from "express";
import cors from "cors";
import { attachRole } from "./middleware/rbac";
import { Store } from "./store";
import { StorePrisma } from "./storePrisma";
import { orgRoutes } from "./routes/orgs";
import { memberRoutes } from "./routes/members";
import { groupRoutes } from "./routes/groups";
import { contributionRoutes } from "./routes/contributions";

const app = express();
const useDb = !!process.env.DATABASE_URL;
const store: any = useDb ? new StorePrisma() : new Store();

app.use(cors());
app.use(express.json());
app.use(attachRole);

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/orgs", orgRoutes(store));
app.use("/members", memberRoutes(store));
app.use("/groups", groupRoutes(store));
app.use("/contributions", contributionRoutes(store));

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Ajo API listening on http://localhost:${port}`);
});