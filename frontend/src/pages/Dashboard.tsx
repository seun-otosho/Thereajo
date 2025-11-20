import { useEffect, useState } from 'react';
import { useAuthStore } from '../stores/authStore';
import { orgApi } from '../lib/api';
import { 
  Users, 
  Group, 
  CreditCard, 
  TrendingUp, 
  DollarSign, 
  Activity 
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface OrganizationStats {
  totalUsers: number;
  totalMembers: number;
  totalGroups: number;
  totalContributions: number;
  totalAmount: number;
  activeGroups: number;
  pendingKYC: number;
  recentContributions: any[];
}

export default function Dashboard() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [stats, setStats] = useState<OrganizationStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      if (user?.orgId) {
        try {
          const response = await orgApi.getOrganizationStats(user.orgId);
          setStats(response.stats);
        } catch (error) {
          console.error('Failed to fetch organization stats:', error);
        } finally {
          setLoading(false);
        }
      } else {
        setLoading(false);
      }
    };

    fetchStats();
  }, [user?.orgId]);

  const statCards = [
    {
      title: 'Total Members',
      value: stats?.totalMembers || 0,
      icon: Users,
      color: 'bg-blue-500',
      change: '+12%',
      changeType: 'increase',
    },
    {
      title: 'Active Groups',
      value: stats?.activeGroups || 0,
      icon: Group,
      color: 'bg-green-500',
      change: '+8%',
      changeType: 'increase',
    },
    {
      title: 'Total Contributions',
      value: stats?.totalContributions || 0,
      icon: CreditCard,
      color: 'bg-purple-500',
      change: '+23%',
      changeType: 'increase',
    },
    {
      title: 'Total Amount',
      value: `₦${(stats?.totalAmount || 0).toLocaleString()}`,
      icon: DollarSign,
      color: 'bg-yellow-500',
      change: '+15%',
      changeType: 'increase',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <h1 className="text-2xl font-bold text-gray-900">
          Welcome back, {user?.firstName}!
        </h1>
        <p className="mt-2 text-gray-600">
          Here's what's happening with your thrift groups today.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => (
          <div key={stat.title} className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className={`${stat.color} rounded-lg p-3`}>
                <stat.icon className="h-6 w-6 text-white" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">{stat.title}</p>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                <p className={`text-sm ${
                  stat.changeType === 'increase' ? 'text-green-600' : 'text-red-600'
                }`}>
                  {stat.change} from last month
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">Recent Contributions</h2>
        </div>
        <div className="p-6">
          {stats?.recentContributions && stats.recentContributions.length > 0 ? (
            <div className="space-y-4">
              {stats.recentContributions.map((contribution) => (
                <div key={contribution.id} className="flex items-center justify-between">
                  <div className="flex items-center">
                    <div className="bg-indigo-100 rounded-full p-2">
                      <Activity className="h-4 w-4 text-indigo-600" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-900">
                        {contribution.member?.name || 'Unknown Member'}
                      </p>
                      <p className="text-sm text-gray-500">
                        {contribution.group?.name || 'Unknown Group'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      ₦{contribution.amount?.toLocaleString()}
                    </p>
                    <p className="text-sm text-gray-500">
                      {new Date(contribution.date).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Activity className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">No recent activity</h3>
              <p className="mt-1 text-sm text-gray-500">
                Get started by creating your first thrift group.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
          <div className="space-y-3">
            <button 
              onClick={() => navigate('/dashboard/groups')}
              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-md border border-gray-200"
            >
              Create New Group
            </button>
            <button 
              onClick={() => navigate('/dashboard/members')}
              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-md border border-gray-200"
            >
              Add New Member
            </button>
            <button 
              onClick={() => navigate('/dashboard/contributions')}
              className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-md border border-gray-200"
            >
              Record Contribution
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Pending KYC</h3>
          <div className="text-center">
            <p className="text-3xl font-bold text-orange-600">{stats?.pendingKYC || 0}</p>
            <p className="text-sm text-gray-500 mt-1">members need verification</p>
            <button className="mt-4 w-full px-4 py-2 bg-orange-600 text-white text-sm font-medium rounded-md hover:bg-orange-700">
              Review KYC Requests
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">System Status</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">API Status</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                Online
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Last Sync</span>
              <span className="text-sm text-gray-900">
                {new Date().toLocaleTimeString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Role</span>
              <span className="text-sm text-gray-900 capitalize">
                {user?.role?.replace('_', ' ')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}