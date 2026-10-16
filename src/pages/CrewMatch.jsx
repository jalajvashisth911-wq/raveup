import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sparkles, Send, Loader2 } from "lucide-react";
import AgentMessageBubble from "@/components/crewmatch/AgentMessageBubble";

const AGENT_NAME = "crew_matchmaker";

const STARTERS = [
  "Which crew should I join?",
  "Find me a crew that fits my taste",
  "Anything with people going alone?",
];

export default function CrewMatch() {
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  // Pick up the member's last matchmaking conversation, if they have one.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const conversations = await base44.agents.listConversations({ agent_name: AGENT_NAME });
        const list = Array.isArray(conversations) ? conversations : conversations?.items || [];
        const latest = list[0];
        if (latest && !cancelled) {
          setConversationId(latest.id);
          setMessages(latest.messages || []);
        }
      } catch (e) {
        // No conversation yet: start a fresh one on the first message.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!conversationId) return;
    const unsubscribe = base44.agents.subscribeToConversation(conversationId, (data) =>
      setMessages(data.messages || [])
    );
    return () => unsubscribe();
  }, [conversationId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const send = async (preset) => {
    const content = (typeof preset === "string" ? preset : input).trim();
    if (!content || sending) return;
    setInput("");
    setSending(true);
    setMessages((prev) => [...prev, { role: "user", content }]);
    try {
      const conversation = conversationId
        ? await base44.agents.getConversation(conversationId)
        : await base44.agents.createConversation({
            agent_name: AGENT_NAME,
            metadata: { name: "Crew match", description: "Crew matchmaking" },
          });
      if (!conversationId && conversation?.id) setConversationId(conversation.id);
      await base44.agents.addMessage(conversation, { role: "user", content });
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "I couldn't reach my notes just now. Try that again?" },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="px-5 pt-12 pb-52">
      <div className="mb-5">
        <h1 className="font-heading text-2xl font-bold flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          Crew Matchmaker
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Reads your genres and event history, then suggests crews worth joining.
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          <div className="h-20 rounded-2xl bg-card animate-pulse" />
          <div className="h-14 w-3/4 rounded-2xl bg-card animate-pulse" />
        </div>
      ) : messages.length === 0 ? (
        <div className="rounded-2xl bg-card border border-border/50 p-5">
          <p className="text-sm text-muted-foreground">
            Ask me and I'll look at what you listen to, what you've RSVP'd to and the crews you've
            joined, then point you at the ones that fit.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((message, index) => (
            <AgentMessageBubble key={index} message={message} />
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 px-4 py-3 rounded-2xl rounded-bl-md bg-card border border-border/50 text-xs text-muted-foreground">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Checking your taste and the open crews…
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

      {!loading && (
        <div
          className="fixed lg:absolute bottom-0 left-1/2 -translate-x-1/2 lg:left-0 lg:translate-x-0 w-full max-w-md lg:max-w-none z-40 px-4"
          style={{ paddingBottom: "calc(5.25rem + env(safe-area-inset-bottom))" }}
        >
          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {STARTERS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => send(starter)}
                  className="px-3 py-1.5 rounded-full text-xs bg-secondary border border-border/50 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {starter}
                </button>
              ))}
            </div>
          )}
          <div className="glass border border-border/50 rounded-2xl p-2 flex items-center gap-2 shadow-2xl">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") send();
              }}
              placeholder="What kind of night are you after?"
              className="border-0 bg-transparent focus-visible:ring-0 h-9"
            />
            <Button
              size="icon"
              onClick={() => send()}
              disabled={!input.trim() || sending}
              className="gradient-primary text-white border-0 rounded-xl shrink-0"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}