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

  listOrgs() {
    return this.data.orgs;
  }

  createOrg(name: string): Organization {
    const org: Organization = { id: uuid(), name, createdAt: now() };
    this.data.orgs.push(org);
    this.persist();
    return org;
  }

  listMembers(orgId?: string) {
    return orgId ? this.data.members.filter(m => m.orgId === orgId) : this.data.members;
  }

  createMember(input: Omit<Member, "id" | "createdAt">): Member {
    const member: Member = { ...input, id: uuid(), createdAt: now() };
    this.data.members.push(member);
    this.persist();
    return member;
  }

  listGroups(orgId?: string) {
    return orgId ? this.data.groups.filter(g => g.orgId === orgId) : this.data.groups;
  }

  createGroup(input: Omit<Group, "id" | "createdAt">): Group {
    const group: Group = { ...input, id: uuid(), createdAt: now() };
    this.data.groups.push(group);
    this.persist();
    return group;
  }

  listContributions(groupId?: string) {
    return groupId ? this.data.contributions.filter(c => c.groupId === groupId) : this.data.contributions;
  }

  createContribution(input: Omit<Contribution, "id">): Contribution {
    const c: Contribution = { ...input, id: uuid() };
    this.data.contributions.push(c);
    this.persist();
    return c;
  }
}