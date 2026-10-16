import { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { ChevronRight, Crosshair, Loader2, Send } from "lucide-react";
import LocatorMessageBubble from "@/components/crewlocator/LocatorMessageBubble";

const AGENT_NAME = "crew_locator";

const STARTERS = [
  "Where is my crew right now?",
  "What's near the main stage?",
  "Who's sharing their location?",
];

// The crew locator, opened from the event's map. One conversation is kept per
// event, so a member can come back to it on the night and pick up where they left.
export default function CrewLocatorSheet({ event, crew }) {
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);
  const conversationName = `Crew locator · ${event.title}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const conversations = await base44.agents.listConversations({ agent_name: AGENT_NAME });
        const list = Array.isArray(conversations) ? conversations : conversations?.items || [];
        const existing = list.find((item) => item.metadata?.name === conversationName);
        if (existing && !cancelled) {
          const conversation = await base44.agents.getConversation(existing.id);
          if (!cancelled) {
            setConversationId(existing.id);
            setMessages(conversation?.messages || []);
          }
        }
      } catch (e) {
        /* no conversation yet: the first message starts one */
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, conversationName]);

  useEffect(() => {
    if (!open || !conversationId) return;
    const unsubscribe = base44.agents.subscribeToConversation(conversationId, (data) =>
      setMessages(data.messages || [])
    );
    return () => unsubscribe();
  }, [open, conversationId]);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending, open]);

  const send = async (preset) => {
    const text = (typeof preset === "string" ? preset : input).trim();
    if (!text || sending) return;
    setInput("");
    setSending(true);
    setMessages((prev) => [...prev, { role: "user", content: text }]);
    // The agent resolves the crew and event by name, so it always answers about
    // the one the member is looking at rather than guessing.
    const context = `(Crew: ${crew?.name || "none"} · Event: ${event.title})`;
    try {
      const conversation = conversationId
        ? await base44.agents.getConversation(conversationId)
        : await base44.agents.createConversation({
            agent_name: AGENT_NAME,
            metadata: { name: conversationName, description: "Finding your crew at this event" },
          });
      if (!conversationId && conversation?.id) setConversationId(conversation.id);
      await base44.agents.addMessage(conversation, { role: "user", content: `${text}\n\n${context}` });
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "I couldn't read the venue map just now. Try that again?" },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full flex items-center gap-3 p-4 rounded-2xl bg-card border border-primary/40 hover:border-primary/70 transition-colors text-left"
      >
        <div className="w-9 h-9 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
          <Crosshair className="w-4 h-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold">Where's my crew?</p>
          <p className="text-xs text-muted-foreground">
            Ask about stages, bars and meetup pins at this venue
          </p>
        </div>
        <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>

      <DrawerContent className="h-[85vh]">
        <DrawerHeader className="pb-3">
          <DrawerTitle className="flex items-center gap-2 text-base">
            <Crosshair className="w-4 h-4 text-primary" />
            Crew locator
          </DrawerTitle>
          <DrawerDescription className="text-xs">
            {event.title} · {crew?.name || "your crew"}
          </DrawerDescription>
        </DrawerHeader>

        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-5 h-5 text-muted-foreground animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <div className="p-4 rounded-2xl bg-secondary border border-border/50">
              <p className="text-sm text-muted-foreground">
                Ask me where your crew is. I can check this venue's places, the crew's meetup pins and
                who's sharing a location right now.
              </p>
            </div>
          ) : (
            messages.map((message, index) => (
              <LocatorMessageBubble key={index} message={message} />
            ))
          )}
          {sending && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 px-4 py-3 rounded-2xl rounded-bl-md bg-secondary border border-border/50 text-xs text-muted-foreground">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Checking the venue map and your crew…
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="p-3 border-t border-border/50">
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
          <div className="flex items-center gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") send();
              }}
              placeholder="Where are they near the entrance?"
              className="h-10"
            />
            <Button
              size="icon"
              onClick={() => send()}
              disabled={!input.trim() || sending}
              className="gradient-primary text-white border-0 shrink-0"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}