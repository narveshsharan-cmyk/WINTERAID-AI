import { useState } from 'react';
import { Bot, Send, ShieldAlert, Loader2 } from 'lucide-react';
import { assistantApi } from '../services/api';

const SAMPLE_PROMPTS = [
  'Which verified location has the highest shortage?',
  'How many blankets are available?',
  'Explain the allocation recommendation.',
  'Summarize pending deliveries.',
  'Which resource category needs replenishment?',
];

export function AIAssistantPanel() {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hello. I am the WINTERAID AI Relief Assistant. Ask me about verified shortages, inventory stock, allocation recommendations, or pending deliveries. All answers are grounded strictly in live backend data.',
      source: 'system',
    },
  ]);

  const askQuestion = async (qText) => {
    const query = (qText ?? question).trim();
    if (!query || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: query }]);
    setQuestion('');
    setLoading(true);
    try {
      const res = await assistantApi.ask(query);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.answer, source: res.source },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Error: ${err.message}`, source: 'error' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="enterprise-card flex flex-col h-[520px]">
      <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-ice text-accent">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">AI Relief Assistant</h3>
            <p className="text-[11px] text-slate-500">
              Data-grounded read-only advisory (cannot execute allocations)
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 bg-surface px-2 py-1 rounded-md border border-slate-200">
          <ShieldAlert className="w-3 h-3 text-accent" />
          Grounded Mode
        </span>
      </div>

      {/* Quick Prompts */}
      <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap gap-1.5 bg-surface/60">
        {SAMPLE_PROMPTS.map((p) => (
          <button
            key={p}
            onClick={() => askQuestion(p)}
            className="text-[11px] px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-accent hover:text-accent transition-colors"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                m.role === 'user'
                  ? 'bg-navy text-white'
                  : 'bg-surface border border-slate-200 text-ink'
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
            Querying live operational store...
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion();
        }}
        className="p-3 border-t border-slate-100 flex items-center gap-2"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about shortages, blankets, deliveries, or allocations..."
          className="flex-1 px-3 py-2 text-xs bg-surface border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="px-3.5 py-2 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          Ask
        </button>
      </form>
    </div>
  );
}
