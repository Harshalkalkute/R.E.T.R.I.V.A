import React, { useState } from 'react';
import { 
  CheckCircle2, 
  AlertCircle, 
  ChevronRight, 
  MapPin, 
  Calendar, 
  RefreshCw,
  Sparkles
} from 'lucide-react';
import type { ItemReport, MatchRecord, User } from '../types/index.ts';
import { compareItemPair } from '../services/api.ts';

interface AIMatchingHubProps {
  matches: MatchRecord[];
  allItems: ItemReport[];
  currentUser: User;
  onOpenItemDetail: (id: string) => void;
  onOpenClaimModal: (item: ItemReport) => void;
  onOpenMessagesModal: (item: ItemReport) => void;
  onAddMatchRecord?: (match: MatchRecord) => void;
}

export const AIMatchingHub: React.FC<AIMatchingHubProps> = ({
  matches,
  allItems,
  currentUser,
  onOpenItemDetail,
  onOpenClaimModal,
  onOpenMessagesModal,
  onAddMatchRecord,
}) => {
  const [selectedMatchId, setSelectedMatchId] = useState<string>(matches[0]?.id || '');
  
  // Custom pairwise tester state
  const [testLostId, setTestLostId] = useState<string>('');
  const [testFoundId, setTestFoundId] = useState<string>('');
  const [testingPair, setTestingPair] = useState(false);
  const [pairTestResult, setPairTestResult] = useState<MatchRecord | null>(null);
  const [pairError, setPairError] = useState<string | null>(null);

  const lostItems = allItems.filter(i => i.type === 'lost');
  const foundItems = allItems.filter(i => i.type === 'found');

  const activeMatch = matches.find(m => m.id === selectedMatchId) || matches[0];
  const lostItem = activeMatch ? allItems.find(i => i.id === activeMatch.lostItemId) : null;
  const foundItem = activeMatch ? allItems.find(i => i.id === activeMatch.foundItemId) : null;

  const handleRunPairwiseTest = async () => {
    if (!testLostId || !testFoundId) {
      setPairError('Please select both a lost item and a found item to compare.');
      return;
    }
    setPairError(null);
    setTestingPair(true);
    setPairTestResult(null);

    try {
      const result = await compareItemPair(testLostId, testFoundId);
      setPairTestResult(result);
      if (onAddMatchRecord && result.confidenceScore >= 60) {
        onAddMatchRecord(result);
      }
    } catch (err: any) {
      setPairError(err.message || 'Comparison failed');
    } finally {
      setTestingPair(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Potential Item Matches
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-xl">
            Review automatic correlation between lost reports and found items based on descriptions, images, location, and dates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs text-slate-300 font-medium">
            {matches.length} Candidate Pair{matches.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Main Inspection Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Match List */}
        <div className="lg:col-span-4 space-y-2.5">
          <div className="flex items-center justify-between px-1 mb-1">
            <span className="text-xs font-semibold text-slate-400">
              Candidate Pairs
            </span>
            <span className="text-[11px] text-slate-500">Ranked by score</span>
          </div>

          <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
            {matches.map(m => {
              const l = allItems.find(i => i.id === m.lostItemId);
              const f = allItems.find(i => i.id === m.foundItemId);
              const isSelected = m.id === (activeMatch?.id || '');

              return (
                <div
                  key={m.id}
                  onClick={() => setSelectedMatchId(m.id)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left ${
                    isSelected
                      ? 'bg-white/[0.08] border-sky-500/40 shadow-sm'
                      : 'bg-[#111726] border-white/[0.06] hover:border-white/[0.14]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-sky-500/10 text-sky-400 border border-sky-500/20">
                      {m.confidenceScore}% Match
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(m.createdAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="text-slate-200 font-medium truncate flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                      <span className="truncate">{l?.title || 'Lost Item'}</span>
                    </div>
                    <div className="text-slate-400 truncate flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                      <span className="truncate">{f?.title || 'Found Item'}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Comparative Inspection */}
        <div className="lg:col-span-8">
          {activeMatch && lostItem && foundItem ? (
            <div className="p-6 rounded-2xl bg-[#111726] border border-white/[0.08] space-y-6">
              {/* Match Header */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-xl bg-sky-500/10 border border-sky-500/20 flex flex-col items-center justify-center shrink-0">
                    <span className="text-lg font-bold text-sky-400">
                      {activeMatch.confidenceScore}%
                    </span>
                    <span className="text-[9px] uppercase tracking-wider text-slate-500 -mt-0.5">Match</span>
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm text-white">Potential Match Identified</h3>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {activeMatch.reasoning}
                    </p>
                  </div>
                </div>

                <div className="flex sm:flex-col gap-2 shrink-0 w-full sm:w-auto">
                  <button
                    onClick={() => onOpenClaimModal(foundItem)}
                    className="flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-medium bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors shadow-sm cursor-pointer"
                  >
                    Initiate Claim
                  </button>
                  <button
                    onClick={() => onOpenMessagesModal(foundItem)}
                    className="flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-medium bg-white/[0.06] border border-white/[0.1] text-slate-200 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer"
                  >
                    Message Finder
                  </button>
                </div>
              </div>

              {/* Side-by-Side Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Lost Item */}
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[10px] font-medium uppercase bg-rose-500/15 text-rose-300 border border-rose-500/25">
                      Lost Report
                    </span>
                    <button
                      onClick={() => onOpenItemDetail(lostItem.id)}
                      className="text-xs text-slate-400 hover:text-white flex items-center gap-0.5"
                    >
                      View details <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="aspect-16/10 rounded-lg bg-slate-950 overflow-hidden border border-white/[0.06]">
                    <img
                      src={lostItem.images[0]}
                      alt={lostItem.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div>
                    <h4 className="font-semibold text-sm text-white truncate">{lostItem.title}</h4>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">{lostItem.description}</p>
                  </div>

                  <div className="text-xs text-slate-400 space-y-1 pt-2 border-t border-white/[0.06]">
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate">{lostItem.location.address}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>{lostItem.date} {lostItem.time || ''}</span>
                    </div>
                  </div>
                </div>

                {/* Found Item */}
                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded text-[10px] font-medium uppercase bg-sky-500/15 text-sky-300 border border-sky-500/25">
                      Found Report
                    </span>
                    <button
                      onClick={() => onOpenItemDetail(foundItem.id)}
                      className="text-xs text-slate-400 hover:text-white flex items-center gap-0.5"
                    >
                      View details <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="aspect-16/10 rounded-lg bg-slate-950 overflow-hidden border border-white/[0.06]">
                    <img
                      src={foundItem.images[0]}
                      alt={foundItem.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div>
                    <h4 className="font-semibold text-sm text-white truncate">{foundItem.title}</h4>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">{foundItem.description}</p>
                  </div>

                  <div className="text-xs text-slate-400 space-y-1 pt-2 border-t border-white/[0.06]">
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate">{foundItem.location.address}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Calendar className="w-3.5 h-3.5 shrink-0" />
                      <span>{foundItem.date} {foundItem.time || ''}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Similarity Dimensions Breakdown */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-3">
                <span className="text-xs font-semibold text-slate-300 block">
                  Similarity Dimensions
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-400">Item Type & Category</span>
                      <span className="text-slate-200 font-medium">
                        {activeMatch.breakdown?.itemTypeScore || 90}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full bg-sky-400 rounded-full"
                        style={{ width: `${activeMatch.breakdown?.itemTypeScore || 90}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-400">Color & Visuals</span>
                      <span className="text-slate-200 font-medium">
                        {activeMatch.breakdown?.colorVisualScore || 85}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full bg-sky-400 rounded-full"
                        style={{ width: `${activeMatch.breakdown?.colorVisualScore || 85}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-400">Brand & Hardware</span>
                      <span className="text-slate-200 font-medium">
                        {activeMatch.breakdown?.brandModelScore || 88}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full bg-sky-400 rounded-full"
                        style={{ width: `${activeMatch.breakdown?.brandModelScore || 88}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-400">Location Proximity</span>
                      <span className="text-slate-200 font-medium">
                        {activeMatch.breakdown?.locationProximityScore || 92}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full bg-sky-400 rounded-full"
                        style={{ width: `${activeMatch.breakdown?.locationProximityScore || 92}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Key points */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-lg bg-emerald-500/[0.04] border border-emerald-500/20 text-xs space-y-2">
                  <div className="flex items-center gap-1.5 text-emerald-300 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Matching Details</span>
                  </div>
                  <ul className="space-y-1 text-slate-300 list-disc list-inside">
                    {activeMatch.keyMatches.map((km, idx) => (
                      <li key={idx} className="text-[11px]">{km}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-lg bg-amber-500/[0.04] border border-amber-500/20 text-xs space-y-2">
                  <div className="flex items-center gap-1.5 text-amber-300 font-medium">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Points to Verify</span>
                  </div>
                  <ul className="space-y-1 text-slate-300 list-disc list-inside">
                    {activeMatch.differencesToVerify.map((diff, idx) => (
                      <li key={idx} className="text-[11px]">{diff}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Recommended Verification Question */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs space-y-1">
                <span className="font-semibold text-slate-300">
                  Recommended Ownership Question:
                </span>
                <p className="text-slate-400 leading-relaxed italic">
                  "{activeMatch.recommendedVerificationQuestion}"
                </p>
              </div>
            </div>
          ) : (
            <div className="p-12 rounded-2xl bg-[#111726] border border-white/[0.08] text-center text-slate-500">
              <p>No active match selected.</p>
            </div>
          )}
        </div>
      </div>

      {/* On-Demand Pairwise Match Comparison Tester */}
      <div className="p-5 rounded-2xl bg-[#111726] border border-white/[0.08] space-y-3.5">
        <div>
          <h3 className="font-semibold text-sm text-white">
            Custom Pair Comparison
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Test correlation between any registered lost item and found item.
          </p>
        </div>

        {pairError && (
          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
            {pairError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs text-slate-400 mb-1">Lost Item</label>
            <select
              value={testLostId}
              onChange={(e) => setTestLostId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white text-xs focus:border-sky-500/50 focus:outline-none"
            >
              <option value="">Select lost report...</option>
              {lostItems.map(item => (
                <option key={item.id} value={item.id}>
                  {item.title} ({item.location.city})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs text-slate-400 mb-1">Found Item</label>
            <select
              value={testFoundId}
              onChange={(e) => setTestFoundId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white text-xs focus:border-sky-500/50 focus:outline-none"
            >
              <option value="">Select found report...</option>
              {foundItems.map(item => (
                <option key={item.id} value={item.id}>
                  {item.title} ({item.location.city})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              onClick={handleRunPairwiseTest}
              disabled={testingPair || !testLostId || !testFoundId}
              className="w-full py-2 rounded-lg text-xs font-medium bg-white/[0.08] hover:bg-white/[0.12] text-white border border-white/[0.1] transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              {testingPair ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Testing...
                </>
              ) : (
                'Compare Items'
              )}
            </button>
          </div>
        </div>

        {pairTestResult && (
          <div className="mt-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white">
                Match Result: {pairTestResult.confidenceScore}%
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] uppercase font-medium bg-sky-500/10 text-sky-400">
                {pairTestResult.confidenceScore >= 60 ? 'Correlation Detected' : 'Low Correlation'}
              </span>
            </div>
            <p className="text-slate-300 leading-relaxed">{pairTestResult.reasoning}</p>
          </div>
        )}
      </div>
    </div>
  );
};
