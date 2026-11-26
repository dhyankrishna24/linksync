import React, { useState } from 'react';
import { Users, Search, Phone, MessageSquare, Mail, User } from 'lucide-react';
import { ContactItem } from '../types';

interface ContactsViewProps {
  contacts: ContactItem[];
  onDial: (number: string) => void;
  onComposeSms: (number: string) => void;
}

export const ContactsView: React.FC<ContactsViewProps> = ({
  contacts,
  onDial,
  onComposeSms
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = contacts.filter((c) => {
    const q = searchQuery.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.phoneNumber.includes(q);
  });

  return (
    <div className="p-8 max-w-5xl mx-auto h-full flex flex-col space-y-6 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-indigo-400" /> Phone Contacts
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Browse contacts from your phone. Start a call or SMS directly with one click.
          </p>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative shrink-0">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Search contacts by name or phone number..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
        />
      </div>

      {/* Contacts List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-2">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((contact) => (
            <div
              key={contact.id}
              className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between hover:border-slate-700 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-800 text-indigo-400 flex items-center justify-center font-bold text-xs uppercase">
                  {contact.name.slice(0, 2)}
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-slate-200">{contact.name}</h4>
                  <p className="text-[11px] text-slate-400">{contact.phoneNumber}</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onDial(contact.phoneNumber)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-emerald-600/30 text-slate-300 hover:text-emerald-400 transition-colors"
                  title="Call Contact"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onComposeSms(contact.phoneNumber)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-indigo-600/30 text-slate-300 hover:text-indigo-400 transition-colors"
                  title="Send SMS"
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          {filtered.length === 0 && (
            <div className="col-span-full h-64 flex flex-col items-center justify-center text-slate-500 text-xs">
              No contacts found
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
