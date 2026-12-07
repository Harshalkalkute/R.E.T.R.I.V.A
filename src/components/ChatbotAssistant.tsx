import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Send, 
  Loader2, 
  MessageSquare,
  Sparkles,
  MapPin,
  Calendar,
  Tag,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  PlusCircle,
  FileText,
  User as UserIcon,
  LogIn,
  AlertCircle
} from 'lucide-react';
import { sendChatMessage, createItemReport, type ChatMatchingItem, type ChatDraftReport } from '../services/api.ts';
import type { ItemReport, User, Category } from '../types/index.ts';

interface MessageItem {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  matchingItems?: ChatMatchingItem[];
  draftReport?: ChatDraftReport;
  suggestedActions?: string[];
  intent?: string;
  isDraftSubmitted?: boolean;
}

interface ChatbotAssistantProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenReportModal: (type: 'lost' | 'found') => void;
  onOpenItemDetail: (id: string) => void;
  allItems: ItemReport[];
  currentUser?: User | null;
  onReportCreated?: (report: Partial<ItemReport>) => Promise<any> | any;
  onNavigateToDashboard?: () => void;
  onOpenAuthModal?: () => void;
}

export const ChatbotAssistant: React.FC<ChatbotAssistantProps> = ({
  isOpen,
  onClose,
  onOpenReportModal,
  onOpenItemDetail,
  allItems,
  currentUser,
  onReportCreated,
  onNavigateToDashboard,
  onOpenAuthModal,
}) => {
  const getInitialWelcome = (): string => {
    if (currentUser && currentUser.name && currentUser.name !== 'Guest User') {
      return `Hello ${currentUser.name}! I'm your RETRIVA conversational assistant.\n\nI can help you search the database for missing property, check your existing reports, or guide you step-by-step to report a lost or found item right here in chat.\n\nWhat can I help you find or report today?`;
    }
    return `Hello! I'm the RETRIVA AI Assistant.\n\nI can help you search registered items, guide you conversationally to report lost or found property, or explain how verified matching and safe handoffs work.\n\nHow can I help you today?`;
  };

  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: 'welcome_1',
      role: 'model',
      content: getInitialWelcome(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestedActions: [
        'I lost an item',
        'I found someone\'s property',
        'Has anyone found my wallet?',
        'How does matching work?'
      ]
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentDraft, setCurrentDraft] = useState<ChatDraftReport | null>(null);
  const [submittingDraft, setSubmittingDraft] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen, loading]);

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query || loading) return;

    const userMsg: MessageItem = {
      id: `usr_${Date.now()}`,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const history = messages.map(m => ({
        role: m.role,
        content: m.content,
      }));

      const res = await sendChatMessage(
        query, 
        history, 
        currentUser?.id, 
        currentDraft || undefined
      );

      if (res.draftReport) {
        setCurrentDraft(res.draftReport);
      }

      const botMsg: MessageItem = {
        id: `bot_${Date.now()}`,
        role: 'model',
        content: res.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        matchingItems: res.matchingItems,
        draftReport: res.draftReport,
        intent: res.intent,
        suggestedActions: res.suggestedActions,
      };

      setMessages(prev => [...prev, botMsg]);
    } catch (err: any) {
      const errMsg: MessageItem = {
        id: `err_${Date.now()}`,
        role: 'model',
        content: "I ran into a temporary issue retrieving data. Please ask again or try rephrasing.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmAndSubmitReport = async (draft: ChatDraftReport, msgId: string) => {
    if (!currentUser || currentUser.name === 'Guest User') {
      if (onOpenAuthModal) {
        onOpenAuthModal();
      }
      return;
    }

    setSubmittingDraft(true);
    try {
      const reportPayload: Partial<ItemReport> = {
        type: draft.type || 'lost',
        title: draft.title || (draft.type === 'lost' ? 'Lost Item' : 'Found Item'),
        category: (draft.category as Category) || 'Other',
        color: draft.color || 'Unknown',
        brand: draft.brand || undefined,
        description: `Reported via conversational AI assistant.\nItem: ${draft.title || ''}\nColor: ${draft.color || ''}\nLocation: ${draft.locationArea || draft.locationCity || ''}`,
        location: {
          city: draft.locationCity || 'Local Area',
          area: draft.locationArea || draft.locationCity || 'Campus / City',
          address: draft.locationAddress || draft.locationArea || '',
        },
        date: draft.date || new Date().toISOString().split('T')[0],
        distinctiveFeatures: draft.distinctiveFeatures || [],
        secretIdentifiers: draft.secretIdentifiers,
        reward: draft.reward,
        images: [],
        status: 'active',
        holdingStatus: draft.type === 'found' ? 'with_finder' : undefined,
      };

      if (onReportCreated) {
        await onReportCreated(reportPayload);
      } else {
        await createItemReport({
          ...reportPayload,
          userId: currentUser.id,
          userContact: {
            name: currentUser.name,
            email: currentUser.email,
            phone: currentUser.phone,
            showPhone: false,
          }
        });
      }

      // Mark message as submitted and clear current draft
      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, isDraftSubmitted: true } : m));
      setCurrentDraft(null);

      // Add a success confirmation message in chat
      const confirmBotMsg: MessageItem = {
        id: `bot_conf_${Date.now()}`,
        role: 'model',
        content: `🎉 **Your ${draft.type.toUpperCase()} report has been registered successfully!**\n\nRETRIVA's AI correlation engine is now monitoring newly reported items. You can view, track, or upload photos to this report anytime from your personal dashboard.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedActions: [
          'View my dashboard',
          'Search for possible matches',
          'Ask another question'
        ]
      };
      setMessages(prev => [...prev, confirmBotMsg]);
    } catch (err: any) {
      alert(err.message || 'Failed to submit report. Please try again.');
    } finally {
      setSubmittingDraft(false);
    }
  };

  const handleClearHistory = () => {
    setCurrentDraft(null);
    setMessages([
      {
        id: `welcome_${Date.now()}`,
        role: 'model',
        content: getInitialWelcome(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedActions: [
          'I lost an item',
          'I found someone\'s property',
          'Has anyone found my wallet?',
          'How does matching work?'
        ]
      }
    ]);
  };

  const defaultQuickPrompts = [
    "Has anyone found a black wallet?",
    "Lost iPhone at library",
    "Show my reports",
    "How does matching work?"
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col rounded-2xl bg-[#0f1624] border border-white/[0.12] shadow-2xl w-[94vw] sm:w-[420px] h-[580px] max-h-[88vh] overflow-hidden backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] bg-[#0c121e]">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <div className="w-7 h-7 rounded-lg bg-sky-500/10 border border-sky-400/20 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-sky-400" />
            </div>
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#0c121e]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-xs text-white">RETRIVA Assistant</span>
              <span className="text-[9px] uppercase tracking-wider font-mono px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/20">
                AI &amp; DB Grounded
              </span>
            </div>
            <p className="text-[10px] text-slate-400">Natural search &amp; conversational reporting</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={handleClearHistory}
            title="Reset conversation"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            title="Close Assistant"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Message Stream */}
      <div className="flex-1 p-3.5 overflow-y-auto space-y-3.5 text-xs">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            {/* Bubble */}
            <div
              className={`max-w-[88%] rounded-xl px-3.5 py-2.5 leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-sky-500 text-slate-950 font-medium'
                  : 'bg-white/[0.04] border border-white/[0.08] text-slate-200'
              }`}
            >
              <div className="whitespace-pre-wrap">{msg.content}</div>

              {/* Matching Items Preview Cards */}
              {msg.matchingItems && msg.matchingItems.length > 0 && (
                <div className="mt-3 pt-3 border-t border-white/[0.08] space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-sky-400 font-semibold mb-1">
                    <span>Found in Database ({msg.matchingItems.length})</span>
                  </div>
                  {msg.matchingItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-lg bg-black/40 border border-white/[0.08] hover:border-sky-500/40 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide ${
                              item.type === 'lost'
                                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/20'
                                : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/20'
                            }`}
                          >
                            {item.type}
                          </span>
                          <span className="font-semibold text-white truncate max-w-[170px]">
                            {item.title}
                          </span>
                        </div>
                        {item.confidence && (
                          <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                            {item.confidence}% match
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-400 mb-2">
                        {item.location && (
                          <div className="flex items-center gap-1 truncate">
                            <MapPin className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                            <span className="truncate">{item.location}</span>
                          </div>
                        )}
                        {item.date && (
                          <div className="flex items-center gap-1 truncate">
                            <Calendar className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                            <span>{item.date}</span>
                          </div>
                        )}
                      </div>

                      {item.matchReason && (
                        <p className="text-[10px] text-slate-300 bg-white/[0.03] p-1.5 rounded mb-2 leading-snug border border-white/[0.04]">
                          💡 {item.matchReason}
                        </p>
                      )}

                      <button
                        onClick={() => {
                          onOpenItemDetail(item.id);
                        }}
                        className="w-full py-1 px-2 rounded bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 flex items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        <span>View Full Report Details</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Conversational Draft Report Card */}
              {msg.draftReport && !msg.isDraftSubmitted && (
                <div className="mt-3 pt-3 border-t border-white/[0.08]">
                  <div className="p-3 rounded-lg bg-sky-950/30 border border-sky-500/30">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        Report Draft ({msg.draftReport.type.toUpperCase()})
                      </span>
                      {msg.draftReport.isComplete ? (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-medium">
                          Ready to submit
                        </span>
                      ) : (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">
                          Details in progress
                        </span>
                      )}
                    </div>

                    <div className="space-y-1 text-[10px] text-slate-300 mb-3 bg-black/30 p-2 rounded border border-white/[0.05]">
                      <div>
                        <strong className="text-slate-400">Item:</strong>{' '}
                        {msg.draftReport.title || 'Incomplete'}
                      </div>
                      <div>
                        <strong className="text-slate-400">Category:</strong>{' '}
                        {msg.draftReport.category || 'Pending'}
                      </div>
                      <div>
                        <strong className="text-slate-400">Color/Brand:</strong>{' '}
                        {[msg.draftReport.color, msg.draftReport.brand].filter(Boolean).join(', ') || 'Not specified'}
                      </div>
                      <div>
                        <strong className="text-slate-400">Location:</strong>{' '}
                        {[msg.draftReport.locationArea, msg.draftReport.locationCity].filter(Boolean).join(', ') || 'Not specified'}
                      </div>
                      <div>
                        <strong className="text-slate-400">Date:</strong>{' '}
                        {msg.draftReport.date || 'Today'}
                      </div>
                      {msg.draftReport.distinctiveFeatures && msg.draftReport.distinctiveFeatures.length > 0 && (
                        <div>
                          <strong className="text-slate-400">Features:</strong>{' '}
                          {msg.draftReport.distinctiveFeatures.join(', ')}
                        </div>
                      )}
                    </div>

                    {/* Action buttons */}
                    <div className="flex flex-col gap-1.5">
                      {currentUser && currentUser.name !== 'Guest User' ? (
                        <button
                          onClick={() => handleConfirmAndSubmitReport(msg.draftReport!, msg.id)}
                          disabled={submittingDraft}
                          className="w-full py-1.5 px-3 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {submittingDraft ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          <span>Confirm &amp; Register Report</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => onOpenAuthModal && onOpenAuthModal()}
                          className="w-full py-1.5 px-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>Sign in to Submit this Report</span>
                        </button>
                      )}

                      <button
                        onClick={() => {
                          onOpenReportModal(msg.draftReport!.type || 'lost');
                        }}
                        className="w-full py-1 px-3 rounded-md bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 text-[10px] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <PlusCircle className="w-3 h-3" />
                        <span>Open in Full Form (Add photos &amp; details)</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <span className="text-[10px] text-slate-500 mt-1 px-1">
              {msg.timestamp}
            </span>

            {/* Dynamic Suggested Action Chips for latest assistant turn */}
            {msg.role === 'model' && msg.suggestedActions && msg.suggestedActions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2 max-w-[90%]">
                {msg.suggestedActions.map((action, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      if (action.toLowerCase().includes('dashboard') && onNavigateToDashboard) {
                        onNavigateToDashboard();
                      } else {
                        handleSend(action);
                      }
                    }}
                    disabled={loading}
                    className="px-2.5 py-1 rounded-full text-[10px] font-medium bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/25 transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1 text-left"
                  >
                    <span>{action}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-white/[0.04] text-slate-400 text-xs w-fit border border-white/[0.05]">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
            <span>Analyzing request &amp; database records...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Quick Prompt Chips when conversation is idle */}
      <div className="px-3 py-1.5 border-t border-white/[0.06] bg-[#0c121e]/60 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
        {defaultQuickPrompts.map((prompt, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(prompt)}
            disabled={loading}
            className="px-2.5 py-1 rounded-md text-[10px] bg-white/[0.04] hover:bg-white/[0.08] text-slate-400 hover:text-slate-200 border border-white/[0.06] whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input bar */}
      <div className="p-2.5 border-t border-white/[0.06] bg-[#0c121e]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-1.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message (e.g. 'I lost my wallet at the gym')..."
            className="flex-1 px-3 py-2 rounded-lg bg-[#080d16] border border-white/[0.08] text-white text-xs placeholder-slate-500 focus:border-sky-500/50 focus:outline-none transition-colors"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Send message"
            className="p-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors cursor-pointer disabled:opacity-40 shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
};
