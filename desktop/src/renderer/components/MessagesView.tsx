import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  Search,
  Send,
  User,
  Plus,
  Phone,
  Check,
  CheckCheck,
  Clock
} from 'lucide-react';
import { SmsThread, SmsMessage } from '../types';
import { api } from '../services/api';

interface MessagesViewProps {
  threads: SmsThread[];
  onSendMessage: (address: string, body: string) => void;
  onDial: (number: string) => void;
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  threads,
  onSendMessage,
  onDial
}) => {
  const [selectedThread, setSelectedThread] = useState<SmsThread | null>(threads[0] || null);
  const [messages, setMessages] = useState<SmsMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isComposingNew, setIsComposingNew] = useState(false);
  const [newRecipient, setNewRecipient] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load messages whenever selected thread changes
  useEffect(() => {
    if (selectedThread) {
      api.getSmsMessages(selectedThread.threadId).then((data) => {
        setMessages(data);
        scrollToBottom();
      });
    }
  }, [selectedThread]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSend = () => {
    if (!inputText.trim()) return;

    if (isComposingNew) {
      if (!newRecipient.trim()) return;
      onSendMessage(newRecipient.trim(), inputText.trim());
      setIsComposingNew(false);
      setInputText('');
    } else if (selectedThread) {
      onSendMessage(selectedThread.address, inputText.trim());
      // Optimistic append
      const optimisticMsg: SmsMessage = {
        id: Date.now().toString(),
        threadId: selectedThread.threadId,
        address: selectedThread.address,
        body: inputText.trim(),
        date: Date.now(),
        type: 'sent',
        read: true
      };
      setMessages((prev) => [...prev, optimisticMsg]);
      setInputText('');
      scrollToBottom();
    }
  };

  const filteredThreads = threads.filter((t) => {
    const q = searchQuery.toLowerCase();
    return (
      (t.contactName && t.contactName.toLowerCase().includes(q)) ||
      t.address.toLowerCase().includes(q) ||
      t.snippet.toLowerCase().includes(q)
    );
  });

  return (
    <div className="h-full flex overflow-hidden bg-slate-950">
      {/* Left Sidebar: Threads List */}
      <div className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0">
        {/* Header & New Chat Button */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-indigo-400" /> Messages
          </h2>
          <button
            onClick={() => {
              setIsComposingNew(true);
              setSelectedThread(null);
              setNewRecipient('');
              setMessages([]);
            }}
            className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
            title="New Conversation"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="p-3 border-b border-slate-800">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Thread List */}
        <div className="flex-1 overflow-y-auto">
          {filteredThreads.map((thread) => {
            const isSelected = selectedThread?.threadId === thread.threadId;
            return (
              <div
                key={thread.threadId}
                onClick={() => {
                  setSelectedThread(thread);
                  setIsComposingNew(false);
                }}
                className={`p-3.5 border-b border-slate-800/60 cursor-pointer transition-colors flex items-center gap-3 ${
                  isSelected ? 'bg-indigo-600/15 border-l-4 border-l-indigo-500' : 'hover:bg-slate-850'
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-slate-800 text-indigo-400 flex items-center justify-center font-bold text-xs shrink-0">
                  {(thread.contactName || thread.address).slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-slate-200 truncate">
                      {thread.contactName || thread.address}
                    </span>
                    <span className="text-[10px] text-slate-500 shrink-0">
                      {new Date(thread.date).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 truncate">{thread.snippet}</p>
                </div>
              </div>
            );
          })}

          {filteredThreads.length === 0 && (
            <div className="p-6 text-center text-xs text-slate-500">No conversations found</div>
          )}
        </div>
      </div>

      {/* Right Pane: Conversation & Composer */}
      <div className="flex-1 flex flex-col h-full bg-slate-950">
        {isComposingNew ? (
          /* New Message Header */
          <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-400">To:</span>
            <input
              type="text"
              placeholder="Enter phone number or contact name..."
              value={newRecipient}
              onChange={(e) => setNewRecipient(e.target.value)}
              className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
              autoFocus
            />
          </div>
        ) : selectedThread ? (
          /* Active Thread Header */
          <div className="p-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-slate-800 text-indigo-400 flex items-center justify-center font-bold text-xs">
                {(selectedThread.contactName || selectedThread.address).slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  {selectedThread.contactName || selectedThread.address}
                </h3>
                {selectedThread.contactName && (
                  <p className="text-[11px] text-slate-400">{selectedThread.address}</p>
                )}
              </div>
            </div>
            <button
              onClick={() => onDial(selectedThread.address)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
              title="Call this number"
            >
              <Phone className="w-4 h-4 text-emerald-400" />
            </button>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
            Select a conversation or start a new message
          </div>
        )}

        {/* Message Bubbles Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {messages.map((msg) => {
            const isOutgoing = msg.type === 'sent' || msg.type === 'outbox';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOutgoing ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[70%] p-3.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                    isOutgoing
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : 'bg-slate-900 text-slate-200 border border-slate-800 rounded-bl-sm'
                  }`}
                >
                  {msg.body}
                </div>
                <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-500 px-1">
                  <span>
                    {new Date(msg.date).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                  {isOutgoing && <CheckCheck className="w-3 h-3 text-indigo-400" />}
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Composer Bar */}
        {(selectedThread || isComposingNew) && (
          <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center gap-2">
            <textarea
              rows={1}
              placeholder="Type an SMS message to send via phone..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 resize-none max-h-24"
            />
            <button
              onClick={handleSend}
              disabled={!inputText.trim()}
              className="p-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:hover:bg-indigo-600 text-white rounded-xl transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
