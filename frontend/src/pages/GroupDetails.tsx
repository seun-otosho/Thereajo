import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Users, DollarSign, Calendar, Plus, Edit, Trash2, TrendingUp } from 'lucide-react';
import { groupApi, contributionApi, Group, Contribution } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { toast } from 'sonner';

const GroupDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [group, setGroup] = useState<Group | null>(null);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddContribution, setShowAddContribution] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);

  const canManage = user?.role === 'org_admin' || user?.role === 'agent';

  useEffect(() => {
    if (id) {
      fetchGroupDetails();
      fetchContributions();
    }
  }, [id]);

  const fetchGroupDetails = async () => {
    try {
      const response = await groupApi.getGroup(id!);
      setGroup(response.group);
    } catch (error) {
      console.error('Error fetching group details:', error);
      toast.error('Failed to fetch group details');
      navigate('/groups');
    }
  };

  const fetchContributions = async () => {
    try {
      const response = await contributionApi.listContributions({
        groupId: id,
        limit: 20,
      });
      setContributions(response.contributions);
    } catch (error) {
      console.error('Error fetching contributions:', error);
      toast.error('Failed to fetch contributions');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-NG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="text-center py-12">
        <h3 className="text-lg font-medium text-gray-900 mb-2">Group not found</h3>
        <button
          onClick={() => navigate('/groups')}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Back to Groups
        </button>
      </div>
    );
  }

  const totalContributions = group.stats?.totalContributions || 0;
  const averageContribution = group.stats?.averageContribution || 0;
  const totalMembers = group.stats?.totalMembers || 0;

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => navigate('/groups')}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Groups
        </button>
        
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{group.name}</h1>
            {group.description && (
              <p className="text-gray-600 mt-2">{group.description}</p>
            )}
          </div>
          <div className="flex gap-2">
            {canManage && (
              <>
                <button
                  onClick={() => navigate(`/groups/${group.id}/edit`)}
                  className="flex items-center gap-2 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  <Edit className="w-4 h-4" />
                  Edit
                </button>
                <button
                  onClick={() => setShowAddMember(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                >
                  <Users className="w-4 h-4" />
                  Add Member
                </button>
              </>
            )}
            <button
              onClick={() => setShowAddContribution(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Contribution
            </button>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Members</p>
              <p className="text-2xl font-bold text-gray-900">{totalMembers}</p>
            </div>
            <Users className="w-8 h-8 text-blue-600" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Contributions</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(totalContributions)}</p>
            </div>
            <DollarSign className="w-8 h-8 text-green-600" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Average Contribution</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(averageContribution)}</p>
            </div>
            <TrendingUp className="w-8 h-8 text-purple-600" />
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Cycle Rule</p>
              <p className="text-lg font-bold text-gray-900 capitalize">
                {group.cycleRule?.replace('-', ' ') || 'Not Set'}
              </p>
            </div>
            <Calendar className="w-8 h-8 text-orange-600" />
          </div>
        </div>
      </div>

      {/* Group Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Group Information */}
        <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Group Information</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Name</label>
              <p className="text-gray-900">{group.name}</p>
            </div>
            {group.description && (
              <div>
                <label className="block text-sm font-medium text-gray-700">Description</label>
                <p className="text-gray-900">{group.description}</p>
              </div>
            )}
            {group.targetAmount && (
              <div>
                <label className="block text-sm font-medium text-gray-700">Target Amount</label>
                <p className="text-gray-900">{formatCurrency(group.targetAmount)}</p>
              </div>
            )}
            {group.maxMembers && (
              <div>
                <label className="block text-sm font-medium text-gray-700">Maximum Members</label>
                <p className="text-gray-900">{group.maxMembers}</p>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700">Status</label>
              <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                group.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
              }`}>
                {group.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Created</label>
              <p className="text-gray-900">{formatDate(group.createdAt)}</p>
            </div>
          </div>
        </div>

        {/* Recent Contributions */}
        <div className="bg-white rounded-lg shadow-md border border-gray-200 p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Recent Contributions</h2>
            <button
              onClick={() => navigate(`/groups/${group.id}/contributions`)}
              className="text-blue-600 hover:text-blue-700 text-sm font-medium"
            >
              View All
            </button>
          </div>
          <div className="space-y-3">
            {contributions.length === 0 ? (
              <p className="text-gray-600 text-center py-4">No contributions yet</p>
            ) : (
              contributions.slice(0, 5).map((contribution) => (
                <div key={contribution.id} className="flex justify-between items-center py-2 border-b border-gray-100 last:border-b-0">
                  <div>
                    <p className="font-medium text-gray-900">{contribution.member.name}</p>
                    <p className="text-sm text-gray-600">{formatDate(contribution.date)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">{formatCurrency(contribution.amount)}</p>
                    {contribution.description && (
                      <p className="text-sm text-gray-600">{contribution.description}</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Add Contribution Modal */}
      {showAddContribution && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Add Contribution</h2>
            <p className="text-gray-600 mb-4">Contribution form will be implemented next</p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowAddContribution(false)}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Member Modal */}
      {showAddMember && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Add Member</h2>
            <p className="text-gray-600 mb-4">Member selection form will be implemented next</p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowAddMember(false)}
                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GroupDetails;