import React, { useState } from 'react';
import { 
  X, 
  ShieldCheck, 
  CheckCircle2, 
  Loader2, 
  Info,
  AlertCircle
} from 'lucide-react';
import type { ItemReport, User } from '../types/index.ts';
import { submitClaim } from '../services/api.ts';

interface ClaimVerificationModalProps {
  item: ItemReport;
  currentUser: User;
  onClose: () => void;
  onSuccess: () => void;
}

export const ClaimVerificationModal: React.FC<ClaimVerificationModalProps> = ({
  item,
  currentUser,
  onClose,
  onSuccess,
}) => {
  const [proofDescription, setProofDescription] = useState('');
  const [securityAnswers, setSecurityAnswers] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proofDescription.trim()) {
      setError('Please provide specific details proving ownership.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await submitClaim({
        itemId: item.id,
        claimantId: currentUser.id,
        claimantName: currentUser.name,
        claimantEmail: currentUser.email,
        proofDescription: proofDescription.trim(),
        securityAnswers: securityAnswers.trim(),
      });
      setSubmitted(true);
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1600);
    } catch (err: any) {
      setError(err.message || 'Failed to submit ownership claim');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-lg my-auto rounded-2xl bg-[#0f1624] border border-white/[0.08] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06] bg-[#0c121e]">
          <h3 className="font-semibold text-sm text-white">
            Ownership Claim
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto text-emerald-400">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="text-base font-semibold text-white">Claim Submitted</h4>
            <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
              Your details were delivered to the finder. You will receive an alert once your claim is reviewed.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
            {error && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Target Item Summary */}
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-center gap-3">
              {item.images?.[0] && (
                <img
                  src={item.images[0]}
                  alt={item.title}
                  className="w-11 h-11 rounded-lg object-cover shrink-0 border border-white/[0.08]"
                />
              )}
              <div className="overflow-hidden">
                <span className="text-[10px] text-slate-500 uppercase font-medium">Claiming Item</span>
                <p className="font-medium text-white text-xs truncate">{item.title}</p>
                <p className="text-slate-400 text-[11px] truncate">
                  {item.location.area}, {item.location.city} • {item.date}
                </p>
              </div>
            </div>

            {/* Proof Description Field */}
            <div className="space-y-1">
              <label className="block font-medium text-slate-300">
                Proof of Ownership *
              </label>
              <textarea
                value={proofDescription}
                onChange={(e) => setProofDescription(e.target.value)}
                rows={3}
                placeholder="Describe details only the true owner would know (e.g. lockscreen wallpaper, card names inside, serial digits, internal engravings)..."
                className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white placeholder-slate-500 focus:border-sky-500/50 focus:outline-none"
                required
              />
              <p className="text-[10px] text-slate-500">
                Specific details prevent false claims and protect both parties.
              </p>
            </div>

            {/* Security Answers */}
            <div className="space-y-1">
              <label className="block font-medium text-slate-300">
                Additional Notes & Proposed Safe Handoff
              </label>
              <textarea
                value={securityAnswers}
                onChange={(e) => setSecurityAnswers(e.target.value)}
                rows={2}
                placeholder="Proposed public meetup location, transit station, or preferred hours..."
                className="w-full px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white placeholder-slate-500 focus:border-sky-500/50 focus:outline-none"
              />
            </div>

            <div className="p-3 rounded-lg bg-white/[0.02] border border-white/[0.06] text-[11px] text-slate-400 flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span>
                By submitting this claim, you affirm ownership. For your safety, meet in well-lit public transit stations or police exchange spots.
              </span>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 rounded-lg font-medium bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  'Submit Ownership Claim'
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
