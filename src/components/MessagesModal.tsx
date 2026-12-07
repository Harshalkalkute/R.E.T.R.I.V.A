import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Send, 
  MessageSquare, 
  ShieldCheck, 
  Loader2 
} from 'lucide-react';
import type { ItemReport, Message, User } from '../types/index.ts';
import { fetchMessages, sendMessage } from '../services/api.ts';

interface MessagesModalProps {
  item: ItemReport;
  currentUser: User;
  onClose: () => void;
}

export const MessagesModal: React.FC<MessagesModalProps> = ({
  item,
  currentUser,
  onClose,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadMessages = async () => {
    try {
      const data = await fetchMessages(item.id);
      setMessages(data);
    } catch (err) {
      console.error('Error fetching messages:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages();
    const interval = setInterval(loadMessages, 6000);
    return () => clearInterval(interval);
  }, [item.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || sending) return;

    setSending(true);
    try {
      const receiverId = currentUser.id === item.userId ? 'user_alex' : item.userId;
      const newMsg = await sendMessage({
        itemId: item.id,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderAvatar: currentUser.avatar,
        receiverId,
        content: content.trim(),
      });
      setMessages(prev => [...prev, newMsg]);
      setContent('');
    } catch (err) {
      console.error('Failed to send message:', err);
    } finally {
      setSending(false);
    }
  };

  const quickPhrases = [
    "Could we meet at a transit station information counter?",
    "Can you verify the color and scratches?",
    "I have submitted my proof of ownership.",
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-xl my-auto rounded-2xl bg-[#0f1624] border border-white/[0.08] shadow-2xl overflow-hidden flex flex-col h-[580px] max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/[0.06] bg-[#0c121e]">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-4 h-4 text-sky-400" />
            <div>
              <h3 className="font-semibold text-xs text-white">
                Conversation
              </h3>
              <p className="text-[11px] text-slate-400 truncate max-w-sm">
                Regarding: {item.title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Safety Note */}
        <div className="px-5 py-2 bg-white/[0.02] border-b border-white/[0.06] text-[11px] text-slate-400 flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>Keep coordination inside RETRIVA. Never send money before seeing the item.</span>
        </div>

        {/* Messages Body */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3 text-xs">
          {loading ? (
            <div className="h-full flex items-center justify-center text-slate-500 gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
              <span>Loading messages...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500 space-y-1">
              <p>No messages yet.</p>
              <p className="text-[11px]">Send a note to coordinate safe verification.</p>
            </div>
          ) : (
            messages.map((m) => {
              const isMe = m.senderId === currentUser.id;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mb-0.5 px-1">
                    <span>{m.senderName}</span>
                    <span>•</span>
                    <span>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div
                    className={`max-w-[80%] rounded-xl px-3.5 py-2 leading-relaxed ${
                      isMe
                        ? 'bg-sky-400 text-slate-950 font-medium'
                        : 'bg-white/[0.04] border border-white/[0.06] text-slate-200'
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Phrases */}
        <div className="px-3 py-1.5 border-t border-white/[0.06] bg-white/[0.01] flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {quickPhrases.map((phrase, idx) => (
            <button
              key={idx}
              onClick={() => setContent(phrase)}
              className="px-2.5 py-1 rounded-md text-[10px] bg-white/[0.04] hover:bg-white/[0.08] text-slate-400 hover:text-slate-200 border border-white/[0.06] whitespace-nowrap cursor-pointer transition-colors"
            >
              {phrase}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-2.5 border-t border-white/[0.06] bg-[#0c121e]">
          <form onSubmit={handleSend} className="flex items-center gap-1.5">
            <input
              type="text"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write a message..."
              className="flex-1 px-3 py-2 rounded-lg bg-[#0d1320] border border-white/[0.08] text-white text-xs placeholder-slate-500 focus:border-sky-500/50 focus:outline-none"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={!content.trim() || sending}
              className="p-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 transition-colors cursor-pointer disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
