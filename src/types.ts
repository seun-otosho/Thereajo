export type Role = "super_admin" | "org_admin" | "agent" | "member";

export type Organization = {
  id: string;
  name: string;
  createdAt: string;
};

export type Member = {
  id: string;
  orgId: string;
  name: string;
  phone?: string;
  status: "active" | "inactive" | "pending";
  createdAt: string;
};

export type Group = {
  id: string;
  orgId: string;
  name: string;
  cycleRule?: string;
  createdAt: string;
};

export type Contribution = {
  id: string;
  groupId: string;
  memberId: string;
  amount: number;
  date: string;
};

export type DataShape = {
  orgs: Organization[];
  members: Member[];
  groups: Group[];
  contributions: Contribution[];
};