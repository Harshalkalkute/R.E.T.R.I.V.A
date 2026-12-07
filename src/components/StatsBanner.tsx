import React from 'react';
import { 
  ShieldCheck, 
  Clock, 
  TrendingUp, 
  HeartHandshake,
  CheckCircle2
} from 'lucide-react';

interface StatsBannerProps {
  stats: {
    totalLost: number;
    totalFound: number;
    totalReturned: number;
    highConfidenceMatches: number;
    activeRecoveryRate: string;
    avgMatchTimeHours: string;
  };
}

export const StatsBanner: React.FC<StatsBannerProps> = ({ stats }) => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="text-center max-w-xl mx-auto">
        <h2 className="text-2xl font-bold text-white tracking-tight">
          Platform Metrics
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">
          Community recovery rates and item resolution performance across our network.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-[#111726] border border-white/[0.08]">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Recovery Rate</span>
            <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <span className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {stats.activeRecoveryRate}
          </span>
          <p className="text-[11px] text-slate-500 mt-1">Across all categories</p>
        </div>

        <div className="p-4 rounded-xl bg-[#111726] border border-white/[0.08]">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Avg Match Time</span>
            <Clock className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <span className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {stats.avgMatchTimeHours}
          </span>
          <p className="text-[11px] text-slate-500 mt-1">From filing to match alert</p>
        </div>

        <div className="p-4 rounded-xl bg-[#111726] border border-white/[0.08]">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Items Reunited</span>
            <HeartHandshake className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <span className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {stats.totalReturned}+
          </span>
          <p className="text-[11px] text-slate-500 mt-1">Confirmed returns</p>
        </div>

        <div className="p-4 rounded-xl bg-[#111726] border border-white/[0.08]">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Potential Matches</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <span className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {stats.highConfidenceMatches}+
          </span>
          <p className="text-[11px] text-slate-500 mt-1">Candidate pairs correlated</p>
        </div>
      </div>

      {/* Safety Info Box */}
      <div className="p-5 rounded-xl bg-white/[0.02] border border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-sky-400 shrink-0" />
          <div>
            <h4 className="text-xs font-semibold text-white">Verified Ownership Standard</h4>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              Contact info is guarded until ownership proof is reviewed. Always arrange exchanges in public transit hubs or police precincts.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
