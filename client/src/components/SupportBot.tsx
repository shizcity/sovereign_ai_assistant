import { useState, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { MessageCircle, X, Send, ChevronDown, AlertCircle } from "lucide-react";
import { GlowLogo } from "@/components/GlowLogo";
import { useLocation } from "wouter";

interface Message {
  role: "user" | "assistant";
  content: string;
}

const QUICK_QUESTIONS = [
  "What's included in Pro?",
  "How does Round Table work?",
  "What are Sentinels?",
  "How do I create a Custom Sentinel?",
];

export function SupportBot() {
  const [location] = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showEscalate, setShowEscalate] = useState(false);
  const [escalateEmail, setEscalateEmail] = useState("");
  const [escalated, setEscalated] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const chatMutation = trpc.support.chat.useMutation();
  const escalateMutation = trpc.support.escalate.useMutation();

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([{
        role: "assistant",
        content: "Hi! I'm Glow Support 👋 I can answer questions about Glow, pricing, features, and more. How can I help you today?",
      }]);
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isTyping) return;
    const userMessage: Message = { role: "user", content: text.trim() };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInput("");
    setIsTyping(true);

    try {
      const result = await chatMutation.mutateAsync({
        messages: updatedMessages,
      });
      setMessages(prev => [...prev, { role: "assistant", content: result.reply }]);
      // Show escalate option after 3 exchanges
      if (updatedMessages.filter(m => m.role === "user").length >= 2) {
        setShowEscalate(true);
      }
    } catch {
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "I'm having trouble connecting right now. Please try again in a moment.",
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleEscalate = async () => {
    const transcript = messages
      .map(m => `${m.role === "user" ? "User" : "Glow Support"}: ${m.content}`)
      .join("\n");
    const lastUserMsg = [...messages].reverse().find(m => m.role === "user")?.content ?? "No question provided";

    try {
      await escalateMutation.mutateAsync({
        transcript,
        question: lastUserMsg,
        userEmail: escalateEmail || undefined,
      });
      setEscalated(true);
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "✅ Your message has been sent to the Glow team! We'll get back to you soon. If you provided an email, expect a reply within 24 hours.",
      }]);
      setShowEscalate(false);
    } catch {
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "Sorry, I couldn't send your message right now. Please try emailing us directly.",
      }]);
    }
  };

  // Hide on pages where the user already has full AI chat access
  const hiddenRoutes = ["/chat", "/voice", "/round-table"];
  if (hiddenRoutes.some(r => location.startsWith(r))) return null;

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setIsOpen(o => !o)}
        className="fixed bottom-24 right-6 z-50 w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-95"
        style={{
          background: "linear-gradient(135deg, #06b6d4, #8b5cf6)",
          boxShadow: "0 0 24px rgba(6, 182, 212, 0.4), 0 4px 20px rgba(0,0,0,0.4)",
        }}
        aria-label="Open support chat"
      >
        {isOpen ? (
          <X className="w-6 h-6 text-white" />
        ) : (
          <MessageCircle className="w-6 h-6 text-white" />
        )}
      </button>

      {/* Chat window */}
      {isOpen && (
        <div
          className="fixed bottom-44 right-6 z-50 w-[360px] max-w-[calc(100vw-24px)] rounded-2xl overflow-hidden shadow-2xl flex flex-col"
          style={{
            background: "linear-gradient(180deg, #0d1117 0%, #0a0f1a 100%)",
            border: "1px solid rgba(6, 182, 212, 0.2)",
            boxShadow: "0 0 40px rgba(6, 182, 212, 0.15), 0 20px 60px rgba(0,0,0,0.6)",
            maxHeight: "520px",
          }}
        >
          {/* Header */}
          <div
            className="flex items-center gap-3 px-4 py-3 flex-shrink-0"
            style={{ background: "linear-gradient(90deg, rgba(6,182,212,0.15), rgba(139,92,246,0.15))", borderBottom: "1px solid rgba(6,182,212,0.15)" }}
          >
            <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden" style={{ background: "linear-gradient(135deg, #06b6d4, #8b5cf6)" }}>
              <GlowLogo size="sm" showWordmark={false} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-sm leading-tight">Glow Support</p>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" />
                <p className="text-emerald-400 text-[11px]">Online</p>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-gray-400 hover:text-white transition-colors">
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3" style={{ minHeight: 0 }}>
            {/* Quick questions (shown before any user message) */}
            {messages.filter(m => m.role === "user").length === 0 && (
              <div className="space-y-2 pt-1">
                <p className="text-gray-500 text-[11px] text-center">Quick questions</p>
                {QUICK_QUESTIONS.map(q => (
                  <button
                    key={q}
                    onClick={() => sendMessage(q)}
                    className="w-full text-left text-xs text-cyan-300 px-3 py-2 rounded-lg transition-colors hover:bg-cyan-500/10"
                    style={{ border: "1px solid rgba(6,182,212,0.2)" }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "text-white rounded-br-sm"
                      : "text-gray-100 rounded-bl-sm"
                  }`}
                  style={
                    msg.role === "user"
                      ? { background: "linear-gradient(135deg, #06b6d4, #8b5cf6)" }
                      : { background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.08)" }
                  }
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="flex justify-start">
                <div className="px-4 py-3 rounded-2xl rounded-bl-sm" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.08)" }}>
                  <div className="flex gap-1 items-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}

            {/* Escalation form */}
            {showEscalate && !escalated && (
              <div className="rounded-xl p-3 space-y-2" style={{ background: "rgba(139,92,246,0.1)", border: "1px solid rgba(139,92,246,0.2)" }}>
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-purple-400 flex-shrink-0" />
                  <p className="text-purple-300 text-xs font-medium">Need human help?</p>
                </div>
                <input
                  type="email"
                  placeholder="Your email (optional)"
                  value={escalateEmail}
                  onChange={e => setEscalateEmail(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white placeholder-gray-500 outline-none focus:border-purple-400"
                />
                <Button
                  size="sm"
                  onClick={handleEscalate}
                  disabled={escalateMutation.isPending}
                  className="w-full text-xs h-8"
                  style={{ background: "linear-gradient(135deg, #8b5cf6, #6d28d9)" }}
                >
                  {escalateMutation.isPending ? "Sending..." : "Contact Glow Team"}
                </Button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="px-3 py-3 flex-shrink-0" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
            <div className="flex gap-2 items-center">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendMessage(input)}
                placeholder="Ask anything about Glow..."
                className="flex-1 text-sm px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white placeholder-gray-500 outline-none focus:border-cyan-400/50 transition-colors"
                disabled={isTyping}
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || isTyping}
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-all active:scale-95 disabled:opacity-40"
                style={{ background: "linear-gradient(135deg, #06b6d4, #8b5cf6)" }}
              >
                <Send className="w-4 h-4 text-white" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
