import React, { useEffect, useRef, useState } from 'react';
import { Send, CheckCheck, ShieldCheck } from 'lucide-react';
import { Modal } from './Modal';
import { useApp } from '../../store/AppContext';
import { formatDateTime } from '../../lib/exportUtils';
import { fetchTripMessagesFromSupabase } from '../../lib/supabaseDb';

const QUICK_MESSAGES = [
  'I am waiting at the pickup point.',
  'I am near the main entrance.',
  'Please call me.',
  'I cannot find your auto.',
  'I have arrived.',
];

export const TripChatModal: React.FC<{
  open: boolean;
  tripId: string;
  counterpartyLabel: string;
  onClose: () => void;
}> = ({ open, tripId, counterpartyLabel, onClose }) => {
  const { currentUser, tripMessages, sendTripMessage, mergeRemoteTripMessage } = useApp();
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const thread = tripMessages.filter((m) => m.tripId === tripId);

  useEffect(() => {
    if (!open || !tripId) return;
    fetchTripMessagesFromSupabase(tripId).then((remote) => {
      remote.forEach((msg) => mergeRemoteTripMessage(msg));
    });
  }, [open, tripId, mergeRemoteTripMessage]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, thread.length]);

  const handleSend = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    sendTripMessage(tripId, clean);
    setDraft('');
  };

  return (
    <Modal open={open} title={`Chat — ${counterpartyLabel}`} onClose={onClose} maxWidthClass="max-w-lg">
      <div className="flex flex-col gap-3">
        <p className="text-[11px] text-slate-500 flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-indiaGreen shrink-0" />
          Private booking chat — only the assigned passenger and driver can read or reply.
        </p>

        {/* Message List */}
        <div className="h-64 overflow-y-auto rounded-md border border-slate-200 bg-portalBg p-3 space-y-2.5">
          {thread.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-12">
              No messages yet. Use a quick message below or type a reply.
            </p>
          ) : (
            thread.map((msg) => {
              const mine = msg.senderId === currentUser?.id;
              return (
                <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[82%] rounded-lg px-3 py-2 text-xs shadow-sm ${
                      mine
                        ? 'bg-navy text-white rounded-br-none'
                        : 'bg-white border border-slate-200 text-portalText rounded-bl-none'
                    }`}
                  >
                    {!mine && (
                      <p className="font-bold text-[10px] uppercase text-saffron-700 mb-0.5">
                        {msg.senderName} ({msg.senderRole})
                      </p>
                    )}
                    <p className="leading-snug">{msg.body}</p>
                    <p
                      className={`mt-1 text-[10px] flex items-center justify-end gap-1 ${
                        mine ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      <span>{formatDateTime(msg.createdAt)}</span>
                      {mine && <CheckCheck className="h-3 w-3 text-saffron-200" />}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Predefined Quick Messages */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_MESSAGES.map((qm) => (
            <button
              key={qm}
              type="button"
              onClick={() => handleSend(qm)}
              className="rounded-full border border-navy/25 bg-navy-50 px-2.5 py-1 text-[11px] font-semibold text-navy hover:bg-navy hover:text-white transition"
            >
              {qm}
            </button>
          ))}
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(draft);
          }}
          className="flex gap-2"
        >
          <input
            className="vs-input text-sm flex-1"
            placeholder="Type a message..."
            maxLength={500}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" disabled={!draft.trim()} className="vs-btn-saffron px-4 shrink-0">
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </Modal>
  );
};
