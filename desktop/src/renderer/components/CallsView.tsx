import React, { useState } from 'react';
import {
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Delete,
  User,
  Clock,
  Search
} from 'lucide-react';
import { CallLogItem, ActiveCallState } from '../types';

interface CallsViewProps {
  callLogs: CallLogItem[];
  activeCall: ActiveCallState | null;
  onDial: (number: string) => void;
}

export const CallsView: React.FC<CallsViewProps> = ({
  callLogs,
  activeCall,
  onDial
}) => {
  const [dialNumber, setDialNumber] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const dialPadDigits = [
    { num: '1', sub: '' },
    { num: '2', sub: 'ABC' },
    { num: '3', sub: 'DEF' },
    { num: '4', sub: 'GHI' },
    { num: '5', sub: 'JKL' },
    { num: '6', sub: 'MNO' },
    { num: '7', sub: 'PQRS' },
    { num: '8', sub: 'TUV' },
    { num: '9', sub: 'WXYZ' },
    { num: '*', sub: '' },
    { num: '0', sub: '+' },
    { num: '#', sub: '' },
  ];

  const handleDigitClick = (num: string) => {
    setDialNumber((prev) => prev + num);
  };

  const handleBackspace = () => {
    setDialNumber((prev) => prev.slice(0, -1));
  };

  const handleMakeCall = () => {
    if (dialNumber.trim()) {
      onDial(dialNumber.trim());
    }
  };

  const filteredLogs = callLogs.filter((log) => {
    const matchesFilter = filterType === 'all' || log.type === filterType;
    const matchesSearch =
      (log.name && log.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      log.number.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="h-full flex overflow-hidden bg-slate-950">
      {/* Left Column: Dialpad */}
      <div className="w-80 bg-slate-900 border-r border-slate-800 p-6 flex flex-col justify-between shrink-0">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-6">
            <Phone className="w-5 h-5 text-indigo-400" /> Phone Dialer
          </h2>

          {/* Number Display */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 mb-6 flex items-center justify-between">
            <input
              type="text"
              placeholder="Enter phone number..."
              value={dialNumber}
              onChange={(e) => setDialNumber(e.target.value)}
              className="bg-transparent text-lg font-mono font-semibold text-white tracking-wider focus:outline-none w-full"
            />
            {dialNumber && (
              <button
                onClick={handleBackspace}
                className="text-slate-500 hover:text-slate-300 p-1 rounded-lg"
              >
                <Delete className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Dialpad Matrix */}
          <div className="grid grid-cols-3 gap-3">
            {dialPadDigits.map((item) => (
              <button
                key={item.num}
                onClick={() => handleDigitClick(item.num)}
                className="h-14 rounded-2xl bg-slate-800 hover:bg-slate-700/80 active:bg-indigo-600 active:text-white transition-all flex flex-col items-center justify-center border border-slate-700/50 group"
              >
                <span className="text-lg font-bold text-slate-100 group-hover:text-white">
                  {item.num}
                </span>
                {item.sub && (
                  <span className="text-[9px] font-semibold text-slate-400 tracking-wider">
                    {item.sub}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Dial Button */}
        <button
          onClick={handleMakeCall}
          disabled={!dialNumber.trim()}
          className="w-full mt-6 py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:hover:bg-emerald-600 text-white font-bold rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-600/20"
        >
          <PhoneCall className="w-5 h-5" /> Call via Phone
        </button>
      </div>

      {/* Right Column: Call History */}
      <div className="flex-1 flex flex-col h-full bg-slate-950 p-6 space-y-4 overflow-hidden">
        {/* Active Call Alert Banner */}
        {activeCall && activeCall.state !== 'idle' && (
          <div className="p-4 rounded-2xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-between animate-pulse">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                <PhoneIncoming className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white">
                  {activeCall.state === 'ringing' ? 'Incoming Call...' : 'Call In Progress'}
                </h4>
                <p className="text-xs text-slate-300">
                  {activeCall.callerName || activeCall.incomingNumber}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300">
              Active Call
            </span>
          </div>
        )}

        {/* Header & Tabs */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shrink-0">
          <div>
            <h3 className="text-xl font-bold text-white">Call History</h3>
            <p className="text-xs text-slate-400">All calls logged on your phone.</p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search calls..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
              {['all', 'incoming', 'outgoing', 'missed'].map((type) => (
                <button
                  key={type}
                  onClick={() => setFilterType(type)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition-colors ${
                    filterType === type
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-2">
          {filteredLogs.map((log) => {
            const isMissed = log.type === 'missed' || log.type === 'rejected';
            const isIncoming = log.type === 'incoming';
            return (
              <div
                key={log.id}
                className="p-3.5 rounded-xl bg-slate-900 border border-slate-800/80 hover:border-slate-700 flex items-center justify-between transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center ${
                      isMissed
                        ? 'bg-rose-500/20 text-rose-400'
                        : isIncoming
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-indigo-500/20 text-indigo-400'
                    }`}
                  >
                    {isMissed ? (
                      <PhoneMissed className="w-4 h-4" />
                    ) : isIncoming ? (
                      <PhoneIncoming className="w-4 h-4" />
                    ) : (
                      <PhoneOutgoing className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <h4
                      className={`text-xs font-semibold ${
                        isMissed ? 'text-rose-400' : 'text-slate-200'
                      }`}
                    >
                      {log.name || log.number}
                    </h4>
                    <p className="text-[11px] text-slate-400">{log.number}</p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-xs text-slate-300 font-medium">
                      {new Date(log.date).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric'
                      })}
                      ,{' '}
                      {new Date(log.date).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {log.durationSeconds > 0
                        ? `${Math.floor(log.durationSeconds / 60)}m ${log.durationSeconds % 60}s`
                        : '0s'}
                    </div>
                  </div>

                  <button
                    onClick={() => onDial(log.number)}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                    title="Call again"
                  >
                    <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
                  </button>
                </div>
              </div>
            );
          })}

          {filteredLogs.length === 0 && (
            <div className="h-64 flex flex-col items-center justify-center text-slate-500 text-xs">
              No call history found
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
