import React, { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, 
  Send, 
  Bot, 
  Loader2, 
  Minimize2
} from 'lucide-react';

interface AiAssistantDrawerProps {
  language: 'en' | 'sw';
}

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
  isError?: boolean;
}

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({ language }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'ai',
      text: language === 'sw'
        ? 'Jambo! Mimi ni Fixy AI, iliyotengenezwa na Alpha Tech (0117334197), msaidizi wako wa masuala ya uraia na miundombinu. Ninawezaje kukusaidia leo kuhusiana na huduma za umma au mamlaka za serikali nchini Kenya?'
        : 'Habari! I am Fixy AI, developed by Alpha Tech (0117334197), your civic assistant for FixMyCountry Kenya. How can I assist you today with reporting issues, identifying authorities, or understanding Kenyan civic rights?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const quickPrompts = [
    'Who handles water leaks in Nairobi?',
    'Translate my complaint to Kiswahili',
    'How do I report a pothole on Thika Road?',
    'What is the response timeline for KeNHA?'
  ];

  const formatFixyClientError = (rawMessage: unknown): string => {
    const raw = String(rawMessage || '').trim();
    const lower = raw.toLowerCase();
    if (
      lower.includes('503') ||
      lower.includes('unavailable') ||
      lower.includes('high demand') ||
      lower.includes('overloaded') ||
      lower.includes('resource_exhausted') ||
      lower.includes('429')
    ) {
      return language === 'sw'
        ? 'Fixy AI ina maombi mengi kwa sasa. Tafadhali jaribu tena baada ya muda mfupi.'
        : 'Fixy AI is experiencing high demand right now. Please try again in a moment.';
    }
    if (!raw || raw.startsWith('{') || raw.startsWith('[')) {
      return language === 'sw'
        ? 'Imeshindwa kuwasiliana na Fixy AI kwa sasa. Tafadhali jaribu tena.'
        : 'Unable to reach Fixy AI right now. Please try again.';
    }
    return raw;
  };

  const handleSend = async (userText?: string) => {
    const textToSend = (userText ?? input).trim();
    if (!textToSend || loading) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: textToSend,
      timestamp: nowTime
    };

    const aiMsgId = (Date.now() + 1).toString();
    const recentHistory = messages.slice(-6).map(m => ({ sender: m.sender, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    if (!userText) setInput('');
    setLoading(true);
    setStreamingId(null);

    try {
      const payloadBody = JSON.stringify({
        message: textToSend,
        history: recentHistory,
        context: 'User asking civic assistant on FixMyCountry platform'
      });

      const fetchFallbackReply = async (streamErrorMsg?: string): Promise<string> => {
        const fallbackRes = await fetch('/api/ai/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payloadBody,
          signal: controller.signal
        });
        const fallbackData = await fallbackRes.json().catch(() => ({}));
        if (!fallbackRes.ok || fallbackData.error || !fallbackData.reply) {
          throw new Error(fallbackData.error || streamErrorMsg || `Request failed (${fallbackRes.status})`);
        }
        return fallbackData.reply;
      };

      const res = await fetch('/api/ai/assistant/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payloadBody,
        signal: controller.signal
      });

      let aiBubbleAdded = false;
      const ensureBubbleAndUpdate = (text: string, isError = false) => {
        if (!aiBubbleAdded) {
          aiBubbleAdded = true;
          setStreamingId(isError ? null : aiMsgId);
          setLoading(false);
          setMessages((prev) => [
            ...prev,
            {
              id: aiMsgId,
              sender: 'ai',
              text,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              isError
            }
          ]);
        } else {
          setMessages((prev) =>
            prev.map((m) => (m.id === aiMsgId ? { ...m, text, isError } : m))
          );
        }
      };

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => ({}));
        const streamErr = errBody.error || `Request failed (${res.status})`;
        const fallbackReply = await fetchFallbackReply(streamErr);
        ensureBubbleAndUpdate(fallbackReply);
        setStreamingId(null);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulatedText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;

          try {
            const parsed = JSON.parse(payload);
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.chunk) {
              accumulatedText += parsed.chunk;
              ensureBubbleAndUpdate(accumulatedText);
            }
          } catch (parseErr: any) {
            if (parseErr instanceof SyntaxError) continue;
            throw parseErr;
          }
        }
      }

      if (!aiBubbleAdded) {
        const fallbackReply = await fetchFallbackReply();
        ensureBubbleAndUpdate(fallbackReply);
        setStreamingId(null);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      console.error('AI assistant error:', err);
      const errText = formatFixyClientError(err?.message);
      setMessages((prev) => {
        const hasBubble = prev.some((m) => m.id === aiMsgId);
        if (hasBubble) {
          return prev.map((m) => (m.id === aiMsgId ? { ...m, text: errText, isError: true } : m));
        }
        return [
          ...prev,
          {
            id: aiMsgId,
            sender: 'ai',
            text: errText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isError: true
          }
        ];
      });
    } finally {
      setLoading(false);
      setStreamingId(null);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-40 px-4 py-3 rounded-2xl bg-gradient-to-r from-teal-700 to-teal-900 text-white font-bold text-xs shadow-2xl hover:scale-105 transition-all flex items-center space-x-2 border border-teal-500/40"
      >
        <Sparkles className="w-4 h-4 text-amber-400" />
        <span>Ask Fixy AI Assistant</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-40 w-full max-w-sm sm:max-w-md bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden h-[500px]">
      
      {/* Header */}
      <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-lg bg-teal-500/20 text-teal-300">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-xs font-serif">Fixy AI Civic Assistant</h3>
            <p className="text-[10px] text-teal-300">Instant Civic Answers • Kenyan Law &amp; Authorities</p>
          </div>
        </div>
        <button onClick={() => setIsOpen(false)} className="p-1 rounded text-slate-400 hover:text-white">
          <Minimize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Messages Scroll Area */}
      <div className="p-4 overflow-y-auto space-y-3 flex-1 text-xs">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-start space-x-2 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {m.sender === 'ai' && (
              <div className="w-6 h-6 rounded-full bg-teal-700 text-white flex items-center justify-center flex-shrink-0 text-[10px] font-bold">
                AI
              </div>
            )}
            <div
              className={`p-3 rounded-2xl max-w-[80%] space-y-1 ${
                m.sender === 'user'
                  ? 'bg-teal-700 text-white rounded-tr-none'
                  : m.isError
                    ? 'bg-red-50 text-red-800 border border-red-200 rounded-tl-none'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-none'
              }`}
            >
              <p className="leading-relaxed whitespace-pre-wrap">
                {m.text}
                {streamingId === m.id && (
                  <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-teal-600 animate-pulse" />
                )}
              </p>
              <span className="text-[9px] opacity-70 block text-right">{m.timestamp}</span>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center space-x-2 text-slate-400 text-xs">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
            <span>Fixy AI is replying...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Chips */}
      <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex overflow-x-auto space-x-1.5 scrollbar-none">
        {quickPrompts.map((qp, i) => (
          <button
            key={i}
            type="button"
            disabled={loading || streamingId !== null}
            onClick={() => handleSend(qp)}
            className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap hover:bg-teal-50 hover:text-teal-700 disabled:opacity-50"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Input Footer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center space-x-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Fixy about Kenyan authorities or issues..."
          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
        />
        <button
          type="submit"
          disabled={loading || streamingId !== null || !input.trim()}
          className="p-2 rounded-xl bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 text-xs font-bold"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>

    </div>
  );
};
