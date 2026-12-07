import React from 'react';
import { Search } from 'lucide-react';
import type { Category, FilterState } from '../types/index.ts';

interface HeroSectionProps {
  filters: FilterState;
  onFilterChange: (updates: Partial<FilterState>) => void;
  onOpenReportModal: (type: 'lost' | 'found') => void;
  categories: Category[];
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  filters,
  onFilterChange,
  onOpenReportModal,
  categories,
}) => {
  return (
    <div className="relative pt-12 pb-14 sm:pt-16 sm:pb-18 border-b border-white/[0.06]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Clean, Elegant Headline */}
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white leading-tight">
          Recover What's Yours. <br className="hidden sm:inline" />
          <span className="text-slate-300">
            Return What You Found.
          </span>
        </h1>

        {/* Short, Readable Subtitle */}
        <p className="mt-4 text-base sm:text-lg text-slate-400 max-w-xl mx-auto font-normal leading-relaxed">
          An intelligent platform connecting lost belongings with their rightful owners through verified, location-aware matching.
        </p>

        {/* Two Prominent Action Buttons */}
        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            onClick={() => onOpenReportModal('lost')}
            className="px-5 py-2.5 rounded-lg text-sm font-medium bg-white/[0.06] hover:bg-white/[0.1] text-white border border-white/[0.12] transition-colors cursor-pointer"
          >
            Report a Lost Item
          </button>

          <button
            onClick={() => onOpenReportModal('found')}
            className="px-5 py-2.5 rounded-lg text-sm font-medium bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors shadow-sm cursor-pointer"
          >
            Report a Found Item
          </button>
        </div>

        {/* Search Bar */}
        <div className="mt-12 max-w-2xl mx-auto">
          <div className="relative flex items-center rounded-xl bg-[#111726] border border-white/[0.1] shadow-lg shadow-black/20 focus-within:border-sky-500/50 transition-colors">
            <div className="pl-4 text-slate-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={filters.searchQuery}
              onChange={(e) => onFilterChange({ searchQuery: e.target.value })}
              placeholder="Search by keywords, item title, or location..."
              className="w-full bg-transparent px-3 py-3 text-sm text-white placeholder-slate-500 focus:outline-none"
            />
            {filters.searchQuery && (
              <button
                onClick={() => onFilterChange({ searchQuery: '' })}
                className="px-2 text-xs text-slate-500 hover:text-slate-300 mr-1"
              >
                Clear
              </button>
            )}
            <button
              onClick={() => onFilterChange({ searchQuery: filters.searchQuery })}
              className="mr-1.5 px-4 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.12] text-xs font-medium text-white transition-colors cursor-pointer"
            >
              Search
            </button>
          </div>

          {/* Understated Category Chips */}
          <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none justify-start sm:justify-center">
            <button
              onClick={() => onFilterChange({ category: 'All' })}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filters.category === 'All'
                  ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                  : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 border border-white/[0.06] hover:bg-white/[0.06]'
              }`}
            >
              All Items
            </button>
            {categories.slice(0, 6).map((cat) => (
              <button
                key={cat}
                onClick={() => onFilterChange({ category: cat })}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  filters.category === cat
                    ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                    : 'bg-white/[0.03] text-slate-400 hover:text-slate-200 border border-white/[0.06] hover:bg-white/[0.06]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
