export type Role = "super_admin" | "org_admin" | "agent" | "member";

export type UserRole = "super_admin" | "org_admin" | "agent" | "member";
export type KYCStatus = "pending" | "verified" | "rejected" | "expired";
export type PaymentStatus = "pending" | "completed" | "failed" | "refunded" | "cancelled";
export type NotificationType = "email" | "sms" | "push" | "in_app";

export type User = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  orgId?: string;
  kycStatus: KYCStatus;
  createdAt: string;
  updatedAt: string;
};

export type Organization = {
  id: string;
  name: string;
  description?: string;
  logo?: string;
  website?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Member = {
  id: string;
  orgId: string;
  name: string;
  phone?: string;
  status: "active" | "inactive" | "pending";
  userId?: string;
  createdAt: string;
  updatedAt: string;
};

export type Group = {
  id: string;
  orgId: string;
  name: string;
  description?: string;
  cycleRule?: string;
  targetAmount?: number;
  maxMembers?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Contribution = {
  id: string;
  groupId: string;
  memberId: string;
  amount: number;
  date: string;
  createdAt: string;
};

export type Transaction = {
  id: string;
  userId: string;
  orgId: string;
  amount: number;
  currency: string;
  type: string;
  status: PaymentStatus;
  reference: string;
  description?: string;
  paymentMethod?: string;
  provider?: string;
  providerRef?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type Agent = {
  id: string;
  userId: string;
  orgId: string;
  commissionRate: number;
  territory?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type Notification = {
  id: string;
  userId?: string;
  orgId?: string;
  type: NotificationType;
  title: string;
  content: string;
  isRead: boolean;
  createdAt: string;
};

export type ChatMessage = {
  id: string;
  channelId: string;
  userId: string;
  content: string;
  type: string;
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
};

// Legacy types for backward compatibility
export type DataShape = {
  orgs: Organization[];
  members: Member[];
  groups: Group[];
  contributions: Contribution[];
};