"use client";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import Loader from "@/components/ui/loader/Loader";
import { 
  FiDollarSign,
  FiPackage,
  FiUsers,
  FiBriefcase,
  FiMapPin,
  FiMail,
  FiTrendingUp,
  FiCheckCircle,
  FiClock,
  FiAlertCircle,
  FiX,
  FiRefreshCw
} from "react-icons/fi";
interface DashboardData {
  customers: number;
  orders: number;
  revenue: number;
  manufacturers: number;
  savedRoutes: number;
  pendingQuotations: number;
}

// PremiumMetricCard Component
const PremiumMetricCard = ({ title, value, icon: Icon, color, trend }: any) => (
  <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 hover:shadow-md transition-shadow">
    <div className="flex items-start justify-between mb-4">
      <div className={`p-3 rounded-xl ${color}`}>
        <Icon size={24} />
      </div>
      {trend && (
        <div className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${trend > 0 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
          {trend > 0 ? '↑' : '↓'} {Math.abs(trend)}%
        </div>
      )}
    </div>
    <h4 className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">{title}</h4>
    <p className="text-3xl font-bold text-gray-900 dark:text-white">{value}</p>
  </div>
);

// PremiumCard Component
const PremiumCard = ({ title, icon: Icon, children, action }: any) => (
  <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
    <div className="flex items-center justify-between gap-3 mb-6 pb-4 px-6 pt-6 border-b border-gray-100 dark:border-gray-700">
      <div className="flex items-center gap-3">
        {Icon && <div className="text-blue-600 dark:text-blue-400">{Icon}</div>}
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h3>
      </div>
      {action}
    </div>
    <div className="px-6 pb-6">
      {children}
    </div>
  </div>
);

// StatusBadge Component
const StatusBadge = ({ label, value, bgColor, textColor, borderColor }: any) => (
  <div className={`${bgColor} rounded-xl p-4 border ${borderColor} hover:shadow-md transition-shadow`}>
    <div className={`text-xs font-semibold ${textColor} uppercase tracking-wide mb-2`}>{label}</div>
    <div className={`text-2xl font-bold ${textColor}`}>{value}</div>
  </div>
);

export default function DashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [mailCount, setMailCount] = useState(0);

  // Analytics states
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 2); // last 2 years to capture all data
    return d.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [period, setPeriod] = useState<string>("month");
  const [revenueSeries, setRevenueSeries] = useState<Array<{ period: string; revenue: number }>>([]);
  const [quotationSeries, setQuotationSeries] = useState<any[]>([]);
  const [quotationSummary, setQuotationSummary] = useState<any>(null);
  const [mailStats, setMailStats] = useState<any>(null);
  const [freightPerformance, setFreightPerformance] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(false);
  const [revenueError, setRevenueError] = useState<string | null>(null);
  const [quotationError, setQuotationError] = useState<string | null>(null);
  const [mailError, setMailError] = useState<string | null>(null);
  const [freightError, setFreightError] = useState<string | null>(null);

  // 1. Fetch System Stats
  useEffect(() => {
    async function fetchStats() {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/dashboard/stats`);
        const data = await res.json();
        if (data.success) {
          setStats(data);
        }
      } catch (err) {
        console.error("Failed to load dashboard stats", err);
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  // 2. Fetch Mail Count (Async)
  useEffect(() => {
    async function fetchMails() {
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE}/api/mail-monitor/inbox`);
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          setMailCount(data.data.length); // Total recent emails
        }
      } catch (err) {
        console.error("Mail fetch error", err);
      }
    }
    fetchMails();
  }, []);

  // 3. Fetch Analytics (revenue timeseries, quotations, mail replies, freight performance)
  // Move analytics loader out so it can be retried
  async function loadAnalytics() {
    setAnalyticsLoading(true);
    setRevenueError(null);
    setQuotationError(null);
    setMailError(null);
    setFreightError(null);
    try {
      const base = process.env.NEXT_PUBLIC_API_BASE || "";

      // Revenue timeseries
      try {
        const revRes = await fetch(`${base}/api/analytics/revenue?start_date=${startDate}&end_date=${endDate}&period=${period}`);
        if (!revRes.ok) throw new Error(`Status ${revRes.status}`);
        const revData = await revRes.json();
        if (revData && Array.isArray(revData.timeseries)) {
          setRevenueSeries(revData.timeseries.map((r: any) => ({ period: r.period, revenue: Number(r.revenue) || 0 })));
        } else {
          setRevenueSeries([]);
        }
      } catch (e: any) {
        console.error("Revenue fetch error:", e);
        setRevenueError(String(e.message || e));
        setRevenueSeries([]);
      }

      // Quotation analytics
      try {
        const qRes = await fetch(`${base}/api/analytics/quotation?start_date=${startDate}&end_date=${endDate}&period=${period}`);
        if (!qRes.ok) throw new Error(`Status ${qRes.status}`);
        const qData = await qRes.json();
        setQuotationSeries(qData.timeseries || []);
        setQuotationSummary(qData.summary || null);
      } catch (e: any) {
        console.error("Quotation fetch error:", e);
        setQuotationError(String(e.message || e));
        setQuotationSeries([]);
        setQuotationSummary(null);
      }

      // Mail replies
      try {
        const mRes = await fetch(`${base}/api/analytics/mail-replies?start_date=${startDate}&end_date=${endDate}`);
        if (!mRes.ok) throw new Error(`Status ${mRes.status}`);
        const mData = await mRes.json();
        setMailStats(mData || null);
      } catch (e: any) {
        console.error("Mail analytics fetch error:", e);
        setMailError(String(e.message || e));
        setMailStats(null);
      }

      // Freight performance
      try {
        const fRes = await fetch(`${base}/api/analytics/freight?start_date=${startDate}&end_date=${endDate}`);
        if (!fRes.ok) throw new Error(`Status ${fRes.status}`);
        const fData = await fRes.json();
        setFreightPerformance(fData || null);
      } catch (e: any) {
        console.error("Freight analytics fetch error:", e);
        setFreightError(String(e.message || e));
        setFreightPerformance(null);
      }

    } finally {
      setAnalyticsLoading(false);
    }
  }

  useEffect(() => {
    loadAnalytics();
  }, [startDate, endDate, period]);

  const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "";

  // Dev helper: load sample analytics payload from backend /api/analytics/sample
  async function loadSampleData() {
    try {
      setAnalyticsLoading(true);
      const res = await fetch(`${API_BASE}/api/analytics/sample`);
      if (!res.ok) throw new Error(`Status ${res.status}`);
      const data = await res.json();

      if (data.revenue && Array.isArray(data.revenue.timeseries)) {
        setRevenueSeries(data.revenue.timeseries.map((r: any) => ({ period: r.period, revenue: Number(r.revenue) || 0 })));
      }

      if (data.quotation) {
        setQuotationSeries(data.quotation.timeseries || []);
        setQuotationSummary(data.quotation.summary || null);
      }

      if (data.mail) setMailStats(data.mail || null);

      if (data.freight) setFreightPerformance(data.freight || null);
    } catch (err) {
      console.error('Failed to load sample data', err);
      alert('Failed to load sample data: ' + String(err));
    } finally {
      setAnalyticsLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[400px] text-gray-500">
        <Loader size="lg" />
        <p className="mt-4 text-sm">Loading Analytics...</p>
      </div>
    );
  }

  return (
    <div>
      <PageBreadcrumb pageTitle="Analytics Dashboard" />

      {/* Header Section */}
      <div className="py-6 mb-8 border-b border-gray-200 dark:border-gray-700">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Logistics Command Center</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">Real-time insights and performance metrics</p>
      </div>

      {/* --- KPI CARDS ROW --- */}
      <div className="mb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            
            {/* Revenue Card */}
            <PremiumMetricCard 
              title="Total Revenue" 
              value={`₹${stats?.revenue?.toLocaleString() || 0}`} 
              icon={FiDollarSign} 
              color="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400"
              trend={12}
            />

            {/* Orders Card */}
            <PremiumMetricCard 
              title="Total Orders" 
              value={stats?.orders || 0} 
              icon={FiPackage} 
              color="bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"
              trend={8}
            />

            {/* Customers Card */}
            <PremiumMetricCard 
              title="Active Customers" 
              value={stats?.customers || 0} 
              icon={FiUsers} 
              color="bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"
              trend={5}
            />

            {/* Manufacturers Card */}
            <PremiumMetricCard 
              title="Manufacturers" 
              value={stats?.manufacturers || 0} 
              icon={FiBriefcase} 
              color="bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400"
              trend={-2}
            />
          </div>
        </div>

        {/* --- MAIN GRID LAYOUT --- */}
        <div className="mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Left Column: Quick Stats */}
            <div className="space-y-6">
              
              {/* Saved Routes Card */}
              <PremiumCard 
                title="Saved Routes" 
                icon={<FiMapPin size={20} />}
              >
                <div className="space-y-4">
                  <div className="text-center">
                    <p className="text-4xl font-bold text-blue-600 dark:text-blue-400">{stats?.savedRoutes || 0}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">Active routes planned</p>
                  </div>
                  <div className="h-1 bg-linear-to-r from-blue-400 to-blue-600 rounded-full" />
                  <p className="text-xs text-gray-500 dark:text-gray-400">📊 Pending approval: <span className="font-semibold">{stats?.pendingQuotations || 0}</span></p>
                </div>
              </PremiumCard>

              {/* Recent Emails Card */}
              <PremiumCard 
                title="Customer Emails" 
                icon={<FiMail size={20} />}
              >
                <div className="space-y-4">
                  <div className="text-center">
                    <p className="text-4xl font-bold text-indigo-600 dark:text-indigo-400">{mailCount}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">Recent messages</p>
                  </div>
                  <div className="h-1 bg-linear-to-r from-indigo-400 to-indigo-600 rounded-full" />
                  <button onClick={() => router.push('/mail-monitoring')} className="w-full px-4 py-2 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-lg text-sm font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/30 transition-colors">
                    Check Inbox →
                  </button>
                </div>
              </PremiumCard>
            </div>

            {/* Right Column: Revenue Trends */}
            <div className="lg:col-span-2">
              <PremiumCard 
                title="Revenue Trends" 
                icon={<FiTrendingUp size={20} />}
                action={
                  <button onClick={() => loadSampleData()} className="px-3 py-1 text-xs font-medium bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors flex items-center gap-1">
                    <FiRefreshCw size={14} /> Sample Data
                  </button>
                }
              >
                {/* Date & Period Filters */}
                <div className="flex flex-wrap items-center gap-3 mb-6 pb-6 border-b border-gray-100 dark:border-gray-700">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-gray-600 dark:text-gray-400">From</label>
                    <input 
                      type="date" 
                      value={startDate} 
                      onChange={(e) => setStartDate(e.target.value)} 
                      className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-gray-600 dark:text-gray-400">To</label>
                    <input 
                      type="date" 
                      value={endDate} 
                      onChange={(e) => setEndDate(e.target.value)} 
                      className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-gray-600 dark:text-gray-400">Period</label>
                    <select 
                      value={period} 
                      onChange={(e) => setPeriod(e.target.value)} 
                      className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="day">Day</option>
                      <option value="week">Week</option>
                      <option value="month">Month</option>
                    </select>
                  </div>
                  {analyticsLoading && (
                    <div className="ml-auto flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400">
                      <div className="w-2 h-2 bg-blue-600 dark:bg-blue-400 rounded-full animate-pulse" />
                      Loading...
                    </div>
                  )}
                </div>

                {/* Revenue Chart - Enhanced Visualization */}
                <div className="h-72 flex flex-col">
                  {revenueSeries && revenueSeries.length > 0 ? (
                    <div className="flex-1 flex flex-col gap-2.5 overflow-y-auto pr-2">
                      {(() => {
                        const vals = revenueSeries.map((r) => r.revenue);
                        const max = Math.max(...vals, 1);
                        const min = Math.min(...vals, 1);
                        const sorted = [...revenueSeries].sort((a, b) => new Date(b.period).getTime() - new Date(a.period).getTime()).slice(0, 12);
                        
                        return sorted.map((r, i) => {
                          const percentage = ((r.revenue - min) / (max - min || 1)) * 100;
                          const revenueNum = Number(r.revenue) || 0;
                          const isHigher = revenueNum > (max * 0.7);
                          const isLower = revenueNum < (max * 0.3);
                          
                          return (
                            <div key={i} className="flex items-center gap-3 group cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/30 p-2 rounded-lg transition-all duration-200">
                              <span className="text-xs font-medium text-gray-700 dark:text-gray-300 w-24 shrink-0">
                                {new Date(r.period).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })}
                              </span>
                              <div className="flex-1 relative h-8 bg-linear-to-r from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-600 rounded-lg overflow-hidden border border-gray-200 dark:border-gray-600">
                                {/* Gradient bar with animation */}
                                <div
                                  className={`h-full transition-all duration-500 ease-out flex items-center justify-end pr-3 relative group/bar ${
                                    isHigher ? 'bg-linear-to-r from-green-400 to-green-600' :
                                    isLower ? 'bg-linear-to-r from-amber-400 to-amber-600' :
                                    'bg-linear-to-r from-blue-400 to-blue-600 dark:from-blue-500 dark:to-blue-700'
                                  } shadow-sm group-hover:shadow-md`}
                                  style={{ 
                                    width: `${Math.max(percentage, 8)}%`,
                                  }}
                                >
                                  {/* Tooltip on hover */}
                                  <span className="text-xs font-bold text-white opacity-0 group-hover/bar:opacity-100 transition-opacity duration-200 whitespace-nowrap drop-shadow">
                                    ₹{(revenueNum / 1000).toFixed(1)}k
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 w-20 shrink-0">
                                <span className="text-sm font-semibold text-gray-900 dark:text-white text-right w-full">
                                  ₹{(revenueNum / 1000).toFixed(1)}k
                                </span>
                                {isHigher && <span className="text-xs text-green-600 dark:text-green-400 font-bold">📈</span>}
                                {isLower && <span className="text-xs text-amber-600 dark:text-amber-400 font-bold">📉</span>}
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  ) : analyticsLoading ? (
                    <div className="h-full flex items-center justify-center">
                      <div className="w-3/4 space-y-3 animate-pulse">
                        {[1, 2, 3].map((i) => (
                          <div key={i} className="h-6 bg-gray-200 dark:bg-gray-700 rounded-lg" />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center">
                      <div className="text-center">
                        <FiAlertCircle size={32} className="mx-auto text-gray-400 dark:text-gray-600 mb-2" />
                        <p className="text-sm text-gray-500 dark:text-gray-400">No revenue data for selected period</p>
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Try expanding the date range</p>
                      </div>
                    </div>
                  )}
                </div>

                <p className="text-center text-xs text-gray-500 dark:text-gray-400 mt-4">*Revenue aggregated from freight records</p>
              </PremiumCard>
            </div>
          </div>
        </div>

        {/* --- QUOTATIONS & MAIL INSIGHTS --- */}
        <div className="mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Quotations Card */}
            <PremiumCard 
              title="Quotations Summary" 
              icon={<FiCheckCircle size={20} />}
            >
              {quotationError ? (
                <div className="text-center py-8">
                  <FiAlertCircle size={32} className="mx-auto text-red-500 mb-2" />
                  <p className="text-sm text-red-600 dark:text-red-400 mb-3">Failed to load quotations</p>
                  <button onClick={() => loadAnalytics()} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors">
                    Retry
                  </button>
                </div>
              ) : quotationSummary && quotationSummary.total_quotations > 0 ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <StatusBadge 
                      label="Total" 
                      value={quotationSummary.total_quotations || 0}
                      bgColor="bg-linear-to-br from-green-50 to-green-100 dark:from-green-900/30 dark:to-green-800/30"
                      textColor="text-green-700 dark:text-green-300"
                      borderColor="border-green-200 dark:border-green-700"
                    />
                    <StatusBadge 
                      label="Sent" 
                      value={quotationSummary.total_sent || 0}
                      bgColor="bg-linear-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30"
                      textColor="text-blue-700 dark:text-blue-300"
                      borderColor="border-blue-200 dark:border-blue-700"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <StatusBadge 
                      label="Feedback" 
                      value={quotationSummary.total_feedback || 0}
                      bgColor="bg-linear-to-br from-purple-50 to-purple-100 dark:from-purple-900/30 dark:to-purple-800/30"
                      textColor="text-purple-700 dark:text-purple-300"
                      borderColor="border-purple-200 dark:border-purple-700"
                    />
                    <StatusBadge 
                      label="Acceptance Rate" 
                      value={quotationSummary.overall_acceptance_rate ? `${quotationSummary.overall_acceptance_rate}%` : 'N/A'}
                      bgColor="bg-linear-to-br from-orange-50 to-orange-100 dark:from-orange-900/30 dark:to-orange-800/30"
                      textColor="text-orange-700 dark:text-orange-300"
                      borderColor="border-orange-200 dark:border-orange-700"
                    />
                  </div>
                </div>
              ) : analyticsLoading ? (
                <div className="space-y-3 animate-pulse">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-16 bg-gray-200 dark:bg-gray-700 rounded-lg" />
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <FiAlertCircle size={32} className="mx-auto text-gray-400 dark:text-gray-600 mb-2" />
                  <p className="text-sm text-gray-500 dark:text-gray-400">No quotation data available</p>
                </div>
              )}
            </PremiumCard>

            {/* Mail Insights Card */}
            <PremiumCard 
              title="Mail Insights" 
              icon={<FiClock size={20} />}
            >
              {mailError ? (
                <div className="text-center py-8">
                  <FiAlertCircle size={32} className="mx-auto text-red-500 mb-2" />
                  <p className="text-sm text-red-600 dark:text-red-400 mb-3">Failed to load mail analytics</p>
                  <button onClick={() => loadAnalytics()} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors">
                    Retry
                  </button>
                </div>
              ) : mailStats && (mailStats.status_breakdown || mailStats.stats) ? (
                <div className="space-y-4">
                  {/* Status Breakdown */}
                  {mailStats.status_breakdown && mailStats.status_breakdown.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">Status Breakdown</h4>
                      {mailStats.status_breakdown.map((s: any, i: number) => (
                        <div key={i} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/30 rounded-lg">
                          <span className="text-sm text-gray-700 dark:text-gray-300">{s.status}</span>
                          <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">{s.count}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Stats Summary */}
                  {mailStats.stats && (
                    <div className="border-t border-gray-200 dark:border-gray-700 pt-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Total Replies</span>
                        <span className="font-semibold text-gray-900 dark:text-white">{mailStats.stats.total_replies || 0}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Unique Senders</span>
                        <span className="font-semibold text-gray-900 dark:text-white">{mailStats.stats.unique_senders || 0}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Avg Response Time</span>
                        <span className="font-semibold text-gray-900 dark:text-white">{mailStats.response_time?.avg_response_hours ? `${Math.round(mailStats.response_time.avg_response_hours)} hrs` : 'N/A'}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Linked to Quotations</span>
                        <span className="font-semibold text-gray-900 dark:text-white">{mailStats.stats.replies_linked_to_quotations || 0}</span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8">
                  <FiAlertCircle size={32} className="mx-auto text-gray-400 dark:text-gray-600 mb-2" />
                  <p className="text-sm text-gray-500 dark:text-gray-400">No mail data available</p>
                </div>
              )}
            </PremiumCard>
          </div>
        </div>
    </div>
  );
}

// Reusable Stat Card Component (kept for backward compatibility, now uses PremiumMetricCard in render)