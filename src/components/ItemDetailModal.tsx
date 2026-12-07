import React, { useState } from 'react';
import { 
  X, 
  MapPin, 
  Calendar, 
  Award, 
  ShieldCheck, 
  MessageSquare, 
  Share2, 
  Lock, 
  ChevronRight, 
  Info 
} from 'lucide-react';
import type { ItemReport, MatchRecord, User } from '../types/index.ts';

interface ItemDetailModalProps {
  item: ItemReport;
  matches: MatchRecord[];
  currentUser: User;
  onClose: () => void;
  onOpenClaimModal: (item: ItemReport) => void;
  onOpenMessagesModal: (item: ItemReport) => void;
  onSelectMatch: (match: MatchRecord) => void;
  onUpdateStatus?: (itemId: string, status: string) => void;
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({
  item,
  matches,
  currentUser,
  onClose,
  onOpenClaimModal,
  onOpenMessagesModal,
  onSelectMatch,
  onUpdateStatus,
}) => {
  const [selectedImage, setSelectedImage] = useState<string>(
    item.images?.[0] || 'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=800&q=80'
  );
  const [copied, setCopied] = useState(false);

  const isOwner = item.userId === currentUser.id;
  const isLost = item.type === 'lost';

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl my-auto rounded-2xl bg-[#0f1624] border border-white/[0.08] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06] bg-[#0c121e]">
          <div className="flex items-center gap-3">
            <span
              className={`px-2.5 py-0.5 rounded-md text-xs font-medium tracking-wide uppercase ${
                isLost
                  ? 'bg-rose-500/15 text-rose-300 border border-rose-500/25'
                  : 'bg-sky-500/15 text-sky-300 border border-sky-500/25'
              }`}
            >
              {isLost ? 'Lost Report' : 'Found Report'}
            </span>
            <span className="text-xs text-slate-500">ID: {item.id}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleShare}
              className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-300 hover:text-white text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copied ? 'Copied' : 'Share'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Gallery */}
            <div className="space-y-3">
              <div className="relative aspect-4/3 rounded-xl bg-slate-950 border border-white/[0.08] overflow-hidden">
                <img
                  src={selectedImage}
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
                {item.reward && (
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500/90 text-slate-950 shadow">
                    Reward: {item.reward}
                  </div>
                )}
              </div>

              {item.images && item.images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {item.images.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedImage(img)}
                      className={`relative w-14 h-14 rounded-lg overflow-hidden border transition-all cursor-pointer ${
                        selectedImage === img
                          ? 'border-sky-400 opacity-100'
                          : 'border-white/[0.08] opacity-50 hover:opacity-80'
                      }`}
                    >
                      <img src={img} alt="thumb" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              {item.type === 'found' && item.holdingStatus && (
                <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06] flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
                  <div className="text-xs text-slate-300">
                    <span className="font-medium text-white">Current Custody: </span>
                    <span className="capitalize text-sky-300">
                      {item.holdingStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Core Details */}
            <div className="flex flex-col justify-between space-y-4">
              <div>
                <div className="text-xs text-sky-400 font-medium">
                  <span>{item.category}</span>
                  {item.brand && (
                    <>
                      <span className="text-slate-600 mx-1.5">•</span>
                      <span className="text-slate-400">{item.brand}</span>
                    </>
                  )}
                </div>

                <h2 className="text-xl font-bold text-white mt-1">
                  {item.title}
                </h2>

                <p className="mt-3 text-xs sm:text-sm text-slate-300 leading-relaxed bg-white/[0.02] p-3.5 rounded-lg border border-white/[0.06]">
                  {item.description}
                </p>

                {/* Attributes Grid */}
                <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                    <span className="text-slate-500 block text-[10px] uppercase font-medium">Color</span>
                    <span className="font-medium text-slate-200 mt-0.5 block">{item.color}</span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                    <span className="text-slate-500 block text-[10px] uppercase font-medium">Date & Time</span>
                    <span className="font-medium text-slate-200 mt-0.5 block flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {item.date} {item.time ? `@ ${item.time}` : ''}
                    </span>
                  </div>

                  <div className="col-span-2 p-2.5 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                    <span className="text-slate-500 block text-[10px] uppercase font-medium">Location</span>
                    <div className="font-medium text-slate-200 mt-0.5 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <span>{item.location.address}</span>
                        <span className="text-slate-400 block text-[11px]">
                          {item.location.area}, {item.location.city}
                          {item.location.landmark ? ` • Landmark: ${item.location.landmark}` : ''}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Distinctive Features */}
                {item.distinctiveFeatures && item.distinctiveFeatures.length > 0 && (
                  <div className="mt-4">
                    <span className="text-[11px] font-medium text-slate-400 block mb-1.5">
                      Distinctive Features
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {item.distinctiveFeatures.map((feat, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-md text-xs bg-white/[0.04] border border-white/[0.08] text-slate-300"
                        >
                          {feat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Secret Note */}
                {isOwner && item.secretIdentifiers && (
                  <div className="mt-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs">
                    <div className="flex items-center gap-1.5 text-amber-300 font-medium mb-1">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Private Verification Note (Only you can see this)</span>
                    </div>
                    <p className="text-slate-300">{item.secretIdentifiers}</p>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-white/[0.06] flex flex-wrap gap-2.5">
                {!isOwner ? (
                  <>
                    <button
                      onClick={() => onOpenClaimModal(item)}
                      className="flex-1 py-2.5 px-4 rounded-lg text-xs font-medium bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors shadow-sm cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      {isLost ? 'I Found This Item (Contact Owner)' : 'Claim Ownership of This Item'}
                    </button>

                    <button
                      onClick={() => onOpenMessagesModal(item)}
                      className="py-2.5 px-4 rounded-lg text-xs font-medium bg-white/[0.06] border border-white/[0.1] text-slate-200 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <MessageSquare className="w-4 h-4 text-slate-400" />
                      Message
                    </button>
                  </>
                ) : (
                  <div className="w-full flex items-center justify-between gap-3 p-3 rounded-lg bg-white/[0.02] border border-white/[0.06]">
                    <span className="text-xs text-slate-400">You posted this report.</span>
                    {onUpdateStatus && (
                      <div className="flex items-center gap-2">
                        {item.status !== 'returned' && (
                          <button
                            onClick={() => onUpdateStatus(item.id, 'returned')}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30 cursor-pointer"
                          >
                            Mark Safely Returned
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* AI Matches Section */}
          <div className="pt-4 border-t border-white/[0.06]">
            <div className="flex items-center justify-between mb-3">
              <span className="font-semibold text-sm text-white">
                Potential Matches ({matches.length})
              </span>
              <span className="text-xs text-slate-500">
                Automated similarity correlation
              </span>
            </div>

            {matches.length === 0 ? (
              <div className="p-5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center">
                <p className="text-xs text-slate-500">
                  No automated matches detected yet. We'll alert you the moment a matching report is filed.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {matches.map((match) => (
                  <div
                    key={match.id}
                    onClick={() => onSelectMatch(match)}
                    className="p-3.5 rounded-xl bg-[#111726] border border-white/[0.08] hover:border-white/[0.16] transition-colors cursor-pointer flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {match.matchedItem?.images?.[0] && (
                        <img
                          src={match.matchedItem.images[0]}
                          alt="match"
                          className="w-12 h-12 rounded-lg object-cover shrink-0 border border-white/[0.08]"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-white group-hover:text-sky-300 transition-colors truncate">
                            {match.matchedItem?.title || 'Matched Report'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                          {match.reasoning}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20">
                        {match.confidenceScore}% Match
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-300 transition-colors" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Safety Guidelines */}
          <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs text-slate-400 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-300 font-medium">
              <Info className="w-3.5 h-3.5 text-sky-400" />
              <span>Safety Advice</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Always arrange in-person exchanges in public, well-lit spaces (such as transit counters or police station lobbies). Never wire payments prior to physical verification.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
