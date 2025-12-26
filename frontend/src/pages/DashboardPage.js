import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Calendar, FileText, UserCheck, TrendingUp, AlertCircle } from "lucide-react";
import { toast } from "sonner";

const DashboardPage = () => {
  const { api, isAdmin, user } = useAuth();
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await api.get("/dashboard/stats");
      setStats(response.data);
    } catch (error) {
      toast.error("Failed to load dashboard stats");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="spinner" />
      </div>
    );
  }

  const statCards = [
    {
      title: "Total Beneficiaries",
      value: stats?.total_beneficiaries || 0,
      icon: Users,
      color: "text-emerald-600",
      bgColor: "bg-emerald-100",
    },
    {
      title: "Total Redemptions",
      value: stats?.total_redemptions || 0,
      icon: Calendar,
      color: "text-sky-600",
      bgColor: "bg-sky-100",
    },
    {
      title: "Total NES Records",
      value: stats?.total_nes || 0,
      icon: FileText,
      color: "text-violet-600",
      bgColor: "bg-violet-100",
    },
    ...(isAdmin
      ? [
          {
            title: "Pending Approvals",
            value: stats?.pending_users || 0,
            icon: UserCheck,
            color: "text-amber-600",
            bgColor: "bg-amber-100",
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-slate-800">Dashboard</h1>
        <p className="text-slate-500">
          Welcome back, {user?.name}! Here's your program overview.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, index) => (
          <Card
            key={card.title}
            data-testid={`stat-card-${index}`}
            className="border-stone-200 shadow-sm hover:border-emerald-500/50 transition-colors animate-fade-in"
            style={{ animationDelay: `${index * 0.05}s` }}
          >
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">{card.title}</p>
                  <p className="text-3xl font-bold text-slate-800 mt-1">{card.value}</p>
                </div>
                <div className={`w-12 h-12 ${card.bgColor} rounded-lg flex items-center justify-center`}>
                  <card.icon className={`w-6 h-6 ${card.color}`} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Monthly Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-stone-200 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-600" />
              {stats?.current_month} Statistics
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-stone-50 rounded-lg">
              <div>
                <p className="text-sm text-slate-500">Redemptions This Month</p>
                <p className="text-2xl font-bold text-slate-800">{stats?.month_redemptions || 0}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-slate-500">Attendance Rate</p>
                <p className="text-2xl font-bold text-emerald-600">{stats?.redemption_attendance_rate || 0}%</p>
              </div>
            </div>
            <div className="flex items-center justify-between p-4 bg-stone-50 rounded-lg">
              <div>
                <p className="text-sm text-slate-500">NES Records This Month</p>
                <p className="text-2xl font-bold text-slate-800">{stats?.month_nes || 0}</p>
              </div>
              <div className="text-right">
                <p className="text-sm text-slate-500">Attendance Rate</p>
                <p className="text-2xl font-bold text-emerald-600">{stats?.nes_attendance_rate || 0}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions / Info */}
        <Card className="border-stone-200 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-semibold text-slate-800 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-500" />
              Quick Info
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg">
              <h3 className="font-semibold text-emerald-800 mb-1">Your Role</h3>
              <p className="text-sm text-emerald-700 capitalize">{user?.role}</p>
            </div>
            {user?.assigned_areas && user.assigned_areas.length > 0 && (
              <div className="p-4 bg-sky-50 border border-sky-200 rounded-lg">
                <h3 className="font-semibold text-sky-800 mb-1">Assigned Areas</h3>
                <div className="flex flex-wrap gap-2 mt-2">
                  {user.assigned_areas.map((area) => (
                    <span
                      key={area}
                      className="px-2 py-1 bg-sky-100 text-sky-700 text-xs rounded-md"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {isAdmin && stats?.pending_users > 0 && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                <h3 className="font-semibold text-amber-800 mb-1">Action Required</h3>
                <p className="text-sm text-amber-700">
                  You have {stats.pending_users} user(s) waiting for approval.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default DashboardPage;
