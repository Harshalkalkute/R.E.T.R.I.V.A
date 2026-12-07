import React from 'react';
import { MapPin, Calendar, HelpCircle } from 'lucide-react';
import type { ItemReport } from '../types/index.ts';

interface ItemCardProps {
  item: ItemReport;
  onOpenDetail: (id: string) => void;
}

export const ItemCard: React.FC<ItemCardProps> = ({ item, onOpenDetail }) => {
  const isLost = item.type === 'lost';

  return (
    <div
      onClick={() => onOpenDetail(item.id)}
      className="group rounded-xl bg-[#111726] border border-white/[0.08] hover:border-white/[0.18] transition-all duration-200 overflow-hidden cursor-pointer flex flex-col hover:shadow-lg hover:shadow-black/30 hover:-translate-y-0.5"
    >
      {/* Image Container */}
      <div className="relative w-full aspect-16/10 bg-slate-950 overflow-hidden">
        {item.images && item.images.length > 0 ? (
          <img
            src={item.images[0]}
            alt={item.title}
            className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 bg-slate-900/40">
            <HelpCircle className="w-8 h-8 stroke-[1.5]" />
            <span className="text-[11px] mt-1.5 text-slate-500">No photo</span>
          </div>
        )}

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          {isLost ? (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold tracking-wide uppercase bg-rose-500/15 text-rose-300 border border-rose-500/25 backdrop-blur-sm">
              Lost
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold tracking-wide uppercase bg-sky-500/15 text-sky-300 border border-sky-500/25 backdrop-blur-sm">
              Found
            </span>
          )}

          {item.status === 'claimed' && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 backdrop-blur-sm">
              Claimed
            </span>
          )}
          {item.status === 'returned' && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-500/20 text-slate-300 border border-slate-500/30 backdrop-blur-sm">
              Returned
            </span>
          )}
        </div>

        {/* AI Potential Match Badge */}
        {item.matchCount && item.matchCount > 0 ? (
          <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#0b0f17]/90 border border-sky-500/30 text-sky-300 backdrop-blur-sm">
            {item.matchCount} Potential Match{item.matchCount > 1 ? 'es' : ''}
          </div>
        ) : null}

        {/* Reward Tag */}
        {item.reward && (
          <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/15 border border-amber-500/25 text-amber-300 backdrop-blur-sm">
            Reward: {item.reward}
          </div>
        )}
      </div>

      {/* Card Content */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Category & Brand */}
          <div className="text-[11px] text-slate-400 mb-1 flex items-center gap-1.5 font-medium">
            <span className="text-sky-400/90">{item.category}</span>
            {item.brand && (
              <>
                <span className="text-slate-600">•</span>
                <span className="truncate text-slate-400">{item.brand}</span>
              </>
            )}
          </div>

          {/* Title */}
          <h3 className="font-semibold text-sm text-white group-hover:text-sky-300 transition-colors line-clamp-1">
            {item.title}
          </h3>

          {/* Description */}
          <p className="mt-1 text-xs text-slate-400 line-clamp-2 leading-relaxed">
            {item.description}
          </p>

          {/* Tags */}
          {item.distinctiveFeatures && item.distinctiveFeatures.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1">
              {item.distinctiveFeatures.slice(0, 2).map((feat, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded text-[10px] bg-white/[0.04] text-slate-400 border border-white/[0.06] truncate max-w-[170px]"
                >
                  {feat}
                </span>
              ))}
              {item.distinctiveFeatures.length > 2 && (
                <span className="px-1.5 py-0.5 rounded text-[10px] text-slate-500 bg-white/[0.02]">
                  +{item.distinctiveFeatures.length - 2}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Footer: Location & Date */}
        <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-1.5 truncate max-w-[170px]">
            <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="truncate text-[11px] text-slate-300">{item.location.area || item.location.city}</span>
          </div>

          <div className="flex items-center gap-1 text-[11px] text-slate-500 shrink-0">
            <Calendar className="w-3 h-3 text-slate-600" />
            <span>{item.date}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
