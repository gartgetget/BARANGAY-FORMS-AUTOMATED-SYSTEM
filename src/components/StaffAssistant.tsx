import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { Bot, Loader2, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { sendAssistantMessage } from '../api.ts';
import { Language } from '../types.ts';

interface StaffAssistantProps {
  language: Language;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export const StaffAssistant: React.FC<StaffAssistantProps> = ({ language }) => {
  const isFil = language === 'fil';
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', text }];
    setMessages(nextMessages);
    setInput('');
    setError(null);
    setSending(true);

    try {
      const history = nextMessages.slice(-10);
      const response = await sendAssistantMessage(history);
      setMessages((current) => [...current, { role: 'assistant', text: response }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : (isFil ? 'Hindi naipadala ang mensahe.' : 'Could not send your message.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 z-40 flex flex-col items-end gap-3 sm:bottom-5 sm:left-auto sm:right-5">
      {isOpen && (
        <section
          aria-label={isFil ? 'Barangay assistant chat' : 'Barangay assistant chat'}
          className="flex h-[calc(100dvh-8rem)] max-h-[32rem] min-h-[18rem] w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:h-[32rem] sm:w-[22rem] sm:max-h-[calc(100vh-7rem)]"
        >
          <div className="flex items-center justify-between bg-emerald-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10">
                <Bot className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold">{isFil ? 'Kaong Assistant' : 'Kaong Assistant'}</h2>
                <p className="text-[10px] text-emerald-100">{isFil ? 'AI assistant sa serbisyo ng barangay' : 'AI helper for barangay services'}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-lg p-2 text-emerald-100 transition-colors hover:bg-white/10 hover:text-white"
              aria-label={isFil ? 'Isara ang chat' : 'Close chat'}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3">
            {messages.length === 0 && (
              <div className="rounded-xl border border-emerald-100 bg-white p-3 text-xs leading-relaxed text-slate-600">
                <Sparkles className="mb-2 h-4 w-4 text-emerald-700" />
                {isFil
                  ? 'Magtanong tungkol sa pag-request ng dokumento, mga requirement, status, o paggamit ng system. Huwag magpadala ng sensitibong personal na impormasyon.'
                  : 'Ask about requesting documents, requirements, request statuses, or using the system. Please do not share sensitive personal information.'}
              </div>
            )}
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[90%] break-words whitespace-pre-wrap rounded-2xl px-3 py-2.5 text-xs leading-relaxed ${
                  message.role === 'user'
                    ? 'ml-auto rounded-br-sm bg-emerald-800 text-white'
                    : 'mr-auto rounded-bl-sm border border-slate-200 bg-white text-slate-700'
                }`}
              >
                {message.text}
              </div>
            ))}
            {sending && (
              <div className="mr-auto flex items-center gap-2 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" />
                {isFil ? 'Nag-iisip...' : 'Thinking...'}
              </div>
            )}
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="flex items-end gap-2 border-t border-slate-200 bg-white p-3">
            <textarea
              rows={1}
              maxLength={2000}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={isFil ? 'Isulat ang iyong tanong...' : 'Ask a question...'}
              aria-label={isFil ? 'Mensahe' : 'Message'}
              className="max-h-24 min-h-10 min-w-0 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-xs text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label={isFil ? 'Ipadala' : 'Send'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? (isFil ? 'Isara ang assistant' : 'Close assistant') : (isFil ? 'Buksan ang assistant' : 'Open assistant')}
        aria-expanded={isOpen}
        className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-800 text-white shadow-lg transition-colors hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
      >
        {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </div>
  );
};
