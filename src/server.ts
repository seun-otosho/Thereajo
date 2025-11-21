import "dotenv/config";
import express from "express";
import cors from "cors";
import { attachRole } from "./middleware/rbac";
import { Store } from "./store";
import { StorePrisma } from "./storePrisma";
import { authRoutes } from "./routes/auth";
import { orgRoutes as orgRoutesEnhanced } from "./routes/orgs-enhanced";
import { memberRoutes as memberRoutesEnhanced } from "./routes/members-enhanced";
import { orgRoutes } from "./routes/orgs";
import { memberRoutes } from "./routes/members";
import { groupRoutes } from "./routes/groups";
import { contributionRoutes } from "./routes/contributions";
import { groupsEnhancedRouter } from "./routes/groups-enhanced";
import { contributionsEnhancedRouter } from "./routes/contributions-enhanced";

const app = express();
const useDb = !!process.env.DATABASE_URL;
const store: any = useDb ? new StorePrisma() : new Store();

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(attachRole);

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Enhanced API routes (new authentication-based)
app.use("/api/v2/orgs", orgRoutesEnhanced);
app.use("/api/v2/members", memberRoutesEnhanced);
app.use("/api/v2/groups", groupsEnhancedRouter);
app.use("/api/v2/contributions", contributionsEnhancedRouter);

// Legacy API routes (backward compatibility)
app.use("/api/orgs", orgRoutes(store));
app.use("/api/members", memberRoutes(store));
app.use("/api/groups", groupRoutes(store));
app.use("/api/contributions", contributionRoutes(store));

const port = Number(process.env.PORT || 3001);
app.listen(port, () => {
  console.log(`Ajo API listening on http://localhost:${port}`);
});