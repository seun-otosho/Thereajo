import { prisma } from "./db";
import { Contribution, Group, Member, Organization } from "./types";

function parseDate(date: string) {
  return new Date(date);
}

export class StorePrisma {
  async listOrgs() {
    return prisma.organization.findMany();
  }

  async createOrg(name: string): Promise<Organization> {
    const org = await prisma.organization.create({ data: { name } });
    return { id: org.id, name: org.name, createdAt: org.createdAt.toISOString() };
  }

  async listMembers(orgId?: string) {
    const where = orgId ? { orgId } : {};
    const rows = await prisma.member.findMany({ where });
    return rows.map(m => ({ id: m.id, orgId: m.orgId, name: m.name, phone: m.phone ?? undefined, status: m.status as any, createdAt: m.createdAt.toISOString() }));
  }

  async createMember(input: Omit<Member, "id" | "createdAt">): Promise<Member> {
    const m = await prisma.member.create({ data: { orgId: input.orgId, name: input.name, phone: input.phone, status: input.status as any } });
    return { ...input, id: m.id, createdAt: m.createdAt.toISOString() };
  }

  async listGroups(orgId?: string) {
    const where = orgId ? { orgId } : {};
    const rows = await prisma.group.findMany({ where });
    return rows.map(g => ({ id: g.id, orgId: g.orgId, name: g.name, cycleRule: g.cycleRule ?? undefined, createdAt: g.createdAt.toISOString() }));
  }

  async createGroup(input: Omit<Group, "id" | "createdAt">): Promise<Group> {
    const g = await prisma.group.create({ data: { orgId: input.orgId, name: input.name, cycleRule: input.cycleRule } });
    return { ...input, id: g.id, createdAt: g.createdAt.toISOString() };
  }

  async listContributions(groupId?: string) {
    const where = groupId ? { groupId } : {};
    const rows = await prisma.contribution.findMany({ where });
    return rows.map(c => ({ id: c.id, groupId: c.groupId, memberId: c.memberId, amount: c.amount, date: c.date.toISOString() }));
  }

  async createContribution(input: Omit<Contribution, "id">): Promise<Contribution> {
    const c = await prisma.contribution.create({ data: { groupId: input.groupId, memberId: input.memberId, amount: input.amount, date: parseDate(input.date) } });
    return { ...input, id: c.id };
  }
}