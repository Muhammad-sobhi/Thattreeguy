import React, { useEffect, useState } from 'react';
import { useDashboard } from '../hooks/useDashboard';
import { DollarSign, TrendingUp, Briefcase, Percent, Users, MousePointer, Phone, Globe } from 'lucide-react';
import api from '../api/axios';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export default function Analytics() {
  const { stats } = useDashboard();
  const [website, setWebsite] = useState(null);
  const [loadingWebsite, setLoadingWebsite] = useState(true);

  useEffect(() => {
    api.get('/analytics/website')
      .then(res => setWebsite(res.data))
      .catch(err => console.error(err))
      .finally(() => setLoadingWebsite(false));
  }, []);

  const businessMetrics = [
    { label: 'Revenue',   value: `$${stats.total_revenue}`,     icon: <DollarSign size={18}/>, color: 'bg-blue-500'   },
    { label: 'Net Profit',value: `$${stats.net_profit}`,         icon: <TrendingUp size={18}/>, color: 'bg-green-500'  },
    { label: 'Expenses',  value: `$${stats.material_expenses}`,  icon: <Briefcase  size={18}/>, color: 'bg-red-500'    },
    { label: 'Margin',    value: stats.profit_margin,            icon: <Percent    size={18}/>, color: 'bg-purple-500' },
  ];

  const websiteMetrics = [
    { label: 'Visitors (30d)',    value: website?.total_users     ?? '—', icon: <Users        size={18}/>, color: 'bg-sky-500'      },
    { label: 'Sessions (30d)',    value: website?.total_sessions  ?? '—', icon: <Globe        size={18}/>, color: 'bg-indigo-500'   },
    { label: 'Contact Forms',     value: website?.contact_forms   ?? '—', icon: <MousePointer size={18}/>, color: 'bg-orange-500'   },
    { label: 'Phone Clicks',      value: website?.phone_clicks    ?? '—', icon: <Phone        size={18}/>, color: 'bg-teal-500'     },
    { label: 'Conversion Rate',   value: website ? `${website.conversion_rate}%` : '—', icon: <Percent size={18}/>, color: 'bg-pink-500' },
  ];

  return (
    <div className="p-6 space-y-10 pb-20">

      {/* ── Business Financials ── */}
      <div>
        <h1 className="text-3xl font-black mb-2">Financial Health</h1>
        <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-6">From your database</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {businessMetrics.map((m, i) => (
            <div key={i} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
              <div className={`${m.color} w-10 h-10 rounded-xl flex items-center justify-center text-white mb-4`}>
                {m.icon}
              </div>
              <p className="text-xs font-black text-gray-400 uppercase tracking-widest">{m.label}</p>
              <h2 className="text-2xl font-black text-gray-900 mt-1">{m.value}</h2>
            </div>
          ))}
        </div>
      </div>

      {/* ── Website Traffic ── */}
      <div>
        <h1 className="text-3xl font-black mb-2">Website Traffic</h1>
        <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-6">From Google Analytics · Last 30 days</p>

        {loadingWebsite ? (
          <div className="text-xs font-black text-gray-400 uppercase tracking-widest">Loading traffic data...</div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 mb-10">
              {websiteMetrics.map((m, i) => (
                <div key={i} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                  <div className={`${m.color} w-10 h-10 rounded-xl flex items-center justify-center text-white mb-4`}>
                    {m.icon}
                  </div>
                  <p className="text-xs font-black text-gray-400 uppercase tracking-widest">{m.label}</p>
                  <h2 className="text-2xl font-black text-gray-900 mt-1">{m.value}</h2>
                </div>
              ))}
            </div>

            {/* Chart */}
            {website?.chart?.length > 0 && (
              <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-6">Daily Visitors — Last 7 Days</p>
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={website.chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fontWeight: 700 }} />
                    <YAxis tick={{ fontSize: 10, fontWeight: 700 }} />
                    <Tooltip
                      contentStyle={{ borderRadius: '12px', fontSize: '12px', fontWeight: 700 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="users"
                      stroke="#22c55e"
                      strokeWidth={3}
                      dot={{ r: 5, fill: '#22c55e' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </>
        )}
      </div>

    </div>
  );
}
