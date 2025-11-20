import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor to handle token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }

        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refreshToken,
        });

        const { accessToken, refreshToken: newRefreshToken } = response.data.tokens;
        
        localStorage.setItem('accessToken', accessToken);
        localStorage.setItem('refreshToken', newRefreshToken);

        // Retry original request with new token
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return axios(originalRequest);
      } catch (refreshError) {
        // Refresh failed, redirect to login
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: 'super_admin' | 'org_admin' | 'agent' | 'member';
  orgId?: string;
  kycStatus: 'pending' | 'verified' | 'rejected' | 'expired';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  orgId?: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// Auth API functions
export const authApi = {
  login: async (data: LoginRequest) => {
    const response = await apiClient.post('/auth/login', data);
    return response.data as { user: User; tokens: AuthTokens };
  },

  register: async (data: RegisterRequest) => {
    const response = await apiClient.post('/auth/register', data);
    return response.data as { user: User; tokens: AuthTokens };
  },

  refreshToken: async (refreshToken: string) => {
    const response = await apiClient.post('/auth/refresh', { refreshToken });
    return response.data as { tokens: AuthTokens };
  },

  logout: async (refreshToken?: string) => {
    const response = await apiClient.post('/auth/logout', { refreshToken });
    return response.data;
  },

  getProfile: async () => {
    const response = await apiClient.get('/auth/me');
    return response.data as { user: User };
  },

  updateProfile: async (data: Partial<RegisterRequest>) => {
    const response = await apiClient.patch('/auth/me', data);
    return response.data as { user: User };
  },

  changePassword: async (data: ChangePasswordRequest) => {
    const response = await apiClient.post('/auth/change-password', data);
    return response.data;
  },
};

// Organization API functions
export interface Organization {
  id: string;
  name: string;
  description?: string;
  logo?: string;
  website?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrganizationRequest {
  name: string;
  description?: string;
  website?: string;
}

export const orgApi = {
  listOrganizations: async (params?: { limit?: number; offset?: number; search?: string }) => {
    const response = await apiClient.get('/v2/orgs', { params });
    return response.data as { organizations: Organization[]; pagination: any };
  },

  getMyOrganization: async () => {
    const response = await apiClient.get('/v2/orgs/my-org');
    return response.data as { organization: Organization };
  },

  getOrganization: async (id: string) => {
    const response = await apiClient.get(`/v2/orgs/${id}`);
    return response.data as { organization: Organization };
  },

  createOrganization: async (data: CreateOrganizationRequest) => {
    const response = await apiClient.post('/v2/orgs', data);
    return response.data as { organization: Organization };
  },

  updateOrganization: async (id: string, data: Partial<CreateOrganizationRequest>) => {
    const response = await apiClient.patch(`/v2/orgs/${id}`, data);
    return response.data as { organization: Organization };
  },

  deleteOrganization: async (id: string) => {
    const response = await apiClient.delete(`/v2/orgs/${id}`);
    return response.data;
  },

  getOrganizationStats: async (id: string) => {
    const response = await apiClient.get(`/v2/orgs/${id}/stats`);
    return response.data as { stats: any };
  },
};

// Group interfaces
export interface Group {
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
  _count?: {
    memberships: number;
    contributions: number;
  };
  contributions?: Array<{
    amount: number;
    date: string;
  }>;
  stats?: {
    totalContributions: number;
    averageContribution: number;
    totalMembers: number;
    totalInvitations: number;
  };
}

export interface CreateGroupRequest {
  name: string;
  description?: string;
  cycleRule?: string;
  targetAmount?: number;
  maxMembers?: number;
}

export interface UpdateGroupRequest extends Partial<CreateGroupRequest> {
  isActive?: boolean;
}

export interface GroupMember {
  id: string;
  groupId: string;
  memberId: string;
  joinedAt: string;
  isActive: boolean;
  member: {
    id: string;
    name: string;
    phone?: string;
    status: string;
    user?: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
    };
  };
}

// Contribution interfaces
export interface Contribution {
  id: string;
  groupId: string;
  memberId: string;
  amount: number;
  date: string;
  createdAt: string;
  description?: string;
  group: {
    id: string;
    name: string;
    cycleRule?: string;
  };
  member: {
    id: string;
    name: string;
    phone?: string;
    user?: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
    };
  };
}

export interface CreateContributionRequest {
  groupId: string;
  memberId: string;
  amount: number;
  date: string;
  description?: string;
}

export interface UpdateContributionRequest extends Partial<CreateContributionRequest> {}

export interface ContributionStats {
  totalAmount: number;
  averageAmount: number;
  totalCount: number;
}

export interface GroupContributionStats {
  groupId: string;
  overallStats: {
    totalAmount: number;
    averageAmount: number;
    totalCount: number;
    dateRange: {
      start: string;
      end: string;
    };
  };
  memberStats: Array<{
    memberId: string;
    memberName: string;
    memberPhone?: string;
    totalContributions: number;
    averageContribution: number;
    contributionCount: number;
  }>;
}

// Group API functions
export const groupApi = {
  listGroups: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: boolean;
  }) => {
    const response = await apiClient.get('/v2/groups', { params });
    return response.data as { groups: Group[]; pagination: any };
  },

  getGroup: async (id: string) => {
    const response = await apiClient.get(`/v2/groups/${id}`);
    return response.data as { group: Group };
  },

  createGroup: async (data: CreateGroupRequest) => {
    const response = await apiClient.post('/v2/groups', data);
    return response.data as { group: Group };
  },

  updateGroup: async (id: string, data: UpdateGroupRequest) => {
    const response = await apiClient.patch(`/v2/groups/${id}`, data);
    return response.data as { group: Group };
  },

  deleteGroup: async (id: string) => {
    const response = await apiClient.delete(`/v2/groups/${id}`);
    return response.data;
  },

  getGroupMembers: async (groupId: string, params?: { page?: number; limit?: number }) => {
    const response = await apiClient.get(`/v2/groups/${groupId}/members`, { params });
    return response.data as { members: GroupMember[]; pagination: any };
  },

  addGroupMember: async (groupId: string, memberId: string) => {
    const response = await apiClient.post(`/v2/groups/${groupId}/members`, { memberId });
    return response.data as { member: GroupMember };
  },

  removeGroupMember: async (groupId: string, memberId: string) => {
    const response = await apiClient.delete(`/v2/groups/${groupId}/members/${memberId}`);
    return response.data;
  },
};

// Contribution API functions
export const contributionApi = {
  listContributions: async (params?: {
    page?: number;
    limit?: number;
    groupId?: string;
    memberId?: string;
    startDate?: string;
    endDate?: string;
    minAmount?: number;
    maxAmount?: number;
  }) => {
    const response = await apiClient.get('/v2/contributions', { params });
    return response.data as { contributions: Contribution[]; summary: ContributionStats; pagination: any };
  },

  getContribution: async (id: string) => {
    const response = await apiClient.get(`/v2/contributions/${id}`);
    return response.data as { contribution: Contribution };
  },

  createContribution: async (data: CreateContributionRequest) => {
    const response = await apiClient.post('/v2/contributions', data);
    return response.data as { contribution: Contribution };
  },

  updateContribution: async (id: string, data: UpdateContributionRequest) => {
    const response = await apiClient.patch(`/v2/contributions/${id}`, data);
    return response.data as { contribution: Contribution };
  },

  deleteContribution: async (id: string) => {
    const response = await apiClient.delete(`/v2/contributions/${id}`);
    return response.data;
  },

  getGroupContributionStats: async (groupId: string, params?: { startDate?: string; endDate?: string }) => {
    const response = await apiClient.get(`/v2/contributions/group/${groupId}/stats`, { params });
    return response.data as GroupContributionStats;
  },
};

export default apiClient;