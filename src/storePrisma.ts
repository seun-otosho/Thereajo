import { prisma } from "./db";
import { Contribution, Group, Member, Organization } from "./types";

function parseDate(date: string) {
  return new Date(date);
}

export class StorePrisma {
  async listOrgs(limit?: number, offset?: number) {
    return prisma.organization.findMany({ take: limit, skip: offset, orderBy: { createdAt: "desc" } });
  }

  async createOrg(name: string): Promise<Organization> {
    const org = await prisma.organization.create({ data: { name } });
    return { id: org.id, name: org.name, createdAt: org.createdAt.toISOString() };
  }

  async updateOrg(id: string, name: string) {
    try {
      const org = await prisma.organization.update({ where: { id }, data: { name } });
      return { id: org.id, name: org.name, createdAt: org.createdAt.toISOString() };
    } catch {
      return null;
    }
  }

  async deleteOrg(id: string) {
    try {
      await prisma.organization.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  async listMembers(orgId?: string, limit?: number, offset?: number) {
    const where = orgId ? { orgId } : {};
    const rows = await prisma.member.findMany({ where, take: limit, skip: offset, orderBy: { createdAt: "desc" } });
    return rows.map(m => ({ id: m.id, orgId: m.orgId, name: m.name, phone: m.phone ?? undefined, status: m.status as any, createdAt: m.createdAt.toISOString() }));
  }

  async createMember(input: Omit<Member, "id" | "createdAt">): Promise<Member> {
    const m = await prisma.member.create({ data: { orgId: input.orgId, name: input.name, phone: input.phone, status: input.status as any } });
    return { ...input, id: m.id, createdAt: m.createdAt.toISOString() };
  }

  async updateMember(id: string, patch: Partial<Omit<Member, "id" | "createdAt" | "orgId">>) {
    try {
      const m = await prisma.member.update({ where: { id }, data: patch });
      return { id: m.id, orgId: m.orgId, name: m.name, phone: m.phone ?? undefined, status: m.status as any, createdAt: m.createdAt.toISOString() };
    } catch {
      return null;
    }
  }

  async deleteMember(id: string) {
    try {
      await prisma.member.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  async listGroups(orgId?: string, limit?: number, offset?: number) {
    const where = orgId ? { orgId } : {};
    const rows = await prisma.group.findMany({ where, take: limit, skip: offset, orderBy: { createdAt: "desc" } });
    return rows.map(g => ({ id: g.id, orgId: g.orgId, name: g.name, cycleRule: g.cycleRule ?? undefined, createdAt: g.createdAt.toISOString() }));
  }

  async createGroup(input: Omit<Group, "id" | "createdAt">): Promise<Group> {
    const g = await prisma.group.create({ data: { orgId: input.orgId, name: input.name, cycleRule: input.cycleRule } });
    return { ...input, id: g.id, createdAt: g.createdAt.toISOString() };
  }

  async updateGroup(id: string, patch: Partial<Omit<Group, "id" | "createdAt" | "orgId">>) {
    try {
      const g = await prisma.group.update({ where: { id }, data: patch });
      return { id: g.id, orgId: g.orgId, name: g.name, cycleRule: g.cycleRule ?? undefined, createdAt: g.createdAt.toISOString() };
    } catch {
      return null;
    }
  }

  async deleteGroup(id: string) {
    try {
      await prisma.group.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  async listContributions(groupId?: string, limit?: number, offset?: number) {
    const where = groupId ? { groupId } : {};
    const rows = await prisma.contribution.findMany({ where, take: limit, skip: offset, orderBy: { date: "desc" } });
    return rows.map(c => ({ id: c.id, groupId: c.groupId, memberId: c.memberId, amount: c.amount, date: c.date.toISOString() }));
  }

  async createContribution(input: Omit<Contribution, "id">): Promise<Contribution> {
    const c = await prisma.contribution.create({ data: { groupId: input.groupId, memberId: input.memberId, amount: input.amount, date: parseDate(input.date) } });
    return { ...input, id: c.id };
  }

  async deleteContribution(id: string) {
    try {
      await prisma.contribution.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }
}