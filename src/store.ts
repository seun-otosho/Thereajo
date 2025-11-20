import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { v4 as uuid } from "uuid";
import { Contribution, DataShape, Group, Member, Organization } from "./types";

const dataDir = join(process.cwd(), "data");
const dataFile = join(dataDir, "data.json");

function now() {
  return new Date().toISOString();
}

export class Store {
  private data: DataShape;

  constructor() {
    if (!existsSync(dataDir)) mkdirSync(dataDir);
    if (!existsSync(dataFile)) {
      this.data = { orgs: [], members: [], groups: [], contributions: [] };
      this.persist();
    }
    this.data = JSON.parse(readFileSync(dataFile, "utf-8")) as DataShape;
  }

  private persist() {
    writeFileSync(dataFile, JSON.stringify(this.data, null, 2));
  }

  async listOrgs(limit?: number, offset?: number) {
    const rows = this.data.orgs;
    return Promise.resolve(typeof limit === "number" ? rows.slice(offset || 0, (offset || 0) + limit) : rows);
  }

  async createOrg(name: string): Promise<Organization> {
    const org: Organization = { id: uuid(), name, createdAt: now() };
    this.data.orgs.push(org);
    this.persist();
    return Promise.resolve(org);
  }

  async updateOrg(id: string, name: string) {
    const idx = this.data.orgs.findIndex(o => o.id === id);
    if (idx === -1) return Promise.resolve(null);
    this.data.orgs[idx].name = name;
    this.persist();
    return Promise.resolve(this.data.orgs[idx]);
  }

  async deleteOrg(id: string) {
    const before = this.data.orgs.length;
    this.data.orgs = this.data.orgs.filter(o => o.id !== id);
    this.persist();
    return Promise.resolve(before !== this.data.orgs.length);
  }

  async listMembers(orgId?: string, limit?: number, offset?: number) {
    const rows = orgId ? this.data.members.filter(m => m.orgId === orgId) : this.data.members;
    return Promise.resolve(typeof limit === "number" ? rows.slice(offset || 0, (offset || 0) + limit) : rows);
  }

  async createMember(input: Omit<Member, "id" | "createdAt">): Promise<Member> {
    const member: Member = { ...input, id: uuid(), createdAt: now() };
    this.data.members.push(member);
    this.persist();
    return Promise.resolve(member);
  }

  async updateMember(id: string, patch: Partial<Omit<Member, "id" | "createdAt" | "orgId">>) {
    const m = this.data.members.find(x => x.id === id);
    if (!m) return Promise.resolve(null);
    Object.assign(m, patch);
    this.persist();
    return Promise.resolve(m);
  }

  async deleteMember(id: string) {
    const before = this.data.members.length;
    this.data.members = this.data.members.filter(m => m.id !== id);
    this.persist();
    return Promise.resolve(before !== this.data.members.length);
  }

  async listGroups(orgId?: string, limit?: number, offset?: number) {
    const rows = orgId ? this.data.groups.filter(g => g.orgId === orgId) : this.data.groups;
    return Promise.resolve(typeof limit === "number" ? rows.slice(offset || 0, (offset || 0) + limit) : rows);
  }

  async createGroup(input: Omit<Group, "id" | "createdAt">): Promise<Group> {
    const group: Group = { ...input, id: uuid(), createdAt: now() };
    this.data.groups.push(group);
    this.persist();
    return Promise.resolve(group);
  }

  async updateGroup(id: string, patch: Partial<Omit<Group, "id" | "createdAt" | "orgId">>) {
    const g = this.data.groups.find(x => x.id === id);
    if (!g) return Promise.resolve(null);
    Object.assign(g, patch);
    this.persist();
    return Promise.resolve(g);
  }

  async deleteGroup(id: string) {
    const before = this.data.groups.length;
    this.data.groups = this.data.groups.filter(g => g.id !== id);
    this.persist();
    return Promise.resolve(before !== this.data.groups.length);
  }

  async listContributions(groupId?: string, limit?: number, offset?: number) {
    const rows = groupId ? this.data.contributions.filter(c => c.groupId === groupId) : this.data.contributions;
    return Promise.resolve(typeof limit === "number" ? rows.slice(offset || 0, (offset || 0) + limit) : rows);
  }

  async createContribution(input: Omit<Contribution, "id">): Promise<Contribution> {
    const c: Contribution = { ...input, id: uuid() };
    this.data.contributions.push(c);
    this.persist();
    return Promise.resolve(c);
  }

  async deleteContribution(id: string) {
    const before = this.data.contributions.length;
    this.data.contributions = this.data.contributions.filter(c => c.id !== id);
    this.persist();
    return Promise.resolve(before !== this.data.contributions.length);
  }
}