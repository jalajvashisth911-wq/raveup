import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Send, ImageIcon, Camera } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import UserAvatar from "@/components/UserAvatar";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { isChatClosed } from "@/lib/crewLock";
import { getBlockedUserIds, getVerifiedUserIds } from "@/lib/safety";
import { getDisplayName } from "@/lib/userUtils";
import { useAvatars } from "@/lib/avatars";
import VerifiedBadge from "@/components/VerifiedBadge";
import CrewMembersDropdown from "@/components/CrewMembersDropdown";
import MeetupMessageCard from "@/components/chat/MeetupMessageCard";
import MeetupPointSheet from "@/components/meetup/MeetupPointSheet";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function CrewChat({ crew, user, memberAvatars = {} }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [signedUrls, setSignedUrls] = useState({});
  const [viewingMeetup, setViewingMeetup] = useState(null);
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const { toast } = useToast();
  const navigate = useNavigate();
  const [blockedIds, setBlockedIds] = useState([]);
  const [verifiedIds, setVerifiedIds] = useState(new Set());
  const avatars = useAvatars(crew.member_ids || []);

  useEffect(() => {
    getBlockedUserIds(user?.id).then(setBlockedIds).catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    getVerifiedUserIds(crew.member_ids || []).then(setVerifiedIds).catch(() => {});
  }, [crew.id, crew.member_ids]);

  useEffect(() => {
    loadMessages();
  }, [crew.id]);

  useEffect(() => {
    const unsubscribe = base44.entities.ChatMessage.subscribe((event) => {
      if (event.data?.crew_id !== crew.id) return;
      setMessages((prev) => {
        if (event.type === "create" && !prev.find((m) => m.id === event.data.id)) {
          return [...prev, event.data];
        }
        if (event.type === "update") {
          return prev.map((m) => (m.id === event.data.id ? event.data : m));
        }
        if (event.type === "delete") return prev.filter((m) => m.id !== event.data.id);
        return prev;
      });
    });
    return unsubscribe;
  }, [crew.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    loadSignedUrls();
  }, [messages]);

  const loadMessages = async () => {
    setLoading(true);
    try {
      const res = await base44.entities.ChatMessage.filter(
        { crew_id: crew.id },
        { sort: "created_date", limit: 100 }
      );
      setMessages(res.items);
    } finally {
      setLoading(false);
    }
  };

  const loadSignedUrls = async () => {
    // Both a shared photo and a meetup point's reference photo are private files,
    // so each one is signed for this member as it appears.
    const imageMsgs = messages.filter(
      (m) => (m.type === "image" || m.type === "meetup") && m.image_uri && !signedUrls[m.id]
    );
    if (imageMsgs.length === 0) return;
    const urls = { ...signedUrls };
    for (const msg of imageMsgs) {
      try {
        const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: msg.image_uri });
        urls[msg.id] = signed_url;
      } catch (e) {}
    }
    setSignedUrls(urls);
  };

  // One send path for typed messages and for quick replies like "On my way!".
  const sendBody = async (body) => {
    if (!body || sending || isChatClosed(crew.event_date)) return;
    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      id: tempId,
      crew_id: crew.id,
      type: "text",
      text: body,
      user_name: getDisplayName(user),
      created_by_id: user.id,
      created_date: new Date().toISOString(),
      _pending: true,
    };
    setMessages((prev) => [...prev, optimistic]);
    setSending(true);
    try {
      // The server confirms crew membership and writes the member list itself, so a
      // message cannot be posted into a crew the sender is not in.
      const { data } = await base44.functions.invoke("crewChat", {
        action: "send",
        crew_id: crew.id,
        type: "text",
        text: body,
      });
      const created = data.message;
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== tempId);
        const hasReal = withoutTemp.some((m) => m.id === created.id);
        return hasReal ? withoutTemp : [...withoutTemp, created];
      });
    } catch (e) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      toast({ title: "Failed to send message", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  const sendText = () => {
    const body = text.trim();
    if (!body || sending) return;
    setText("");
    sendBody(body);
  };

  const sendImage = async (file) => {
    if (isChatClosed(crew.event_date)) return;
    const tempId = `temp-${Date.now()}`;
    const previewUrl = URL.createObjectURL(file);
    const optimistic = {
      id: tempId,
      crew_id: crew.id,
      type: "image",
      user_name: getDisplayName(user),
      created_by_id: user.id,
      created_date: new Date().toISOString(),
      _pending: true,
      _preview: previewUrl,
    };
    setMessages((prev) => [...prev, optimistic]);
    setSending(true);
    try {
      // The image goes to the server with the message, which stores it itself, so
      // a chat can only ever hold pictures its members actually posted.
      const { data } = await base44.functions.invoke("crewChat", {
        action: "send",
        crew_id: crew.id,
        file,
      });
      const created = data.message;
      setSignedUrls((prev) => ({ ...prev, [created.id]: previewUrl }));
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== tempId);
        const hasReal = withoutTemp.some((m) => m.id === created.id);
        return hasReal ? withoutTemp : [...withoutTemp, created];
      });
    } catch (e) {
      URL.revokeObjectURL(previewUrl);
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      toast({ title: "Failed to upload image", variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // The sender is on the record as user_id (server-written); older messages keep it
  // in created_by_id.
  const senderOf = (m) => m.user_id || m.created_by_id;
  const visibleMessages = messages.filter((m) => !blockedIds.includes(senderOf(m)));
  const closed = isChatClosed(crew.event_date);

  return (
    <div className="flex flex-col h-[50vh]">
      <CrewMembersDropdown crew={crew} user={user} avatars={avatars} verifiedIds={verifiedIds} />
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-3 px-1">
        <div className="text-[11px] leading-snug text-center px-3 py-2 rounded-xl bg-accent/10 border border-accent/20 text-muted-foreground mb-3">
          👋 This crew and its chat are deleted the day after the event. Use Add on a member above to stay friends after that.
        </div>
        {visibleMessages.length === 0 && (
          <p className="text-center text-sm text-muted-foreground py-8">
            No messages yet. Say hi to your crew! 👋
          </p>
        )}
        {visibleMessages.map((msg) => {
          if (msg.type === "system") {
            return (
              <div key={msg.id} className="text-center text-xs text-muted-foreground py-2">
                {msg.text}
              </div>
            );
          }
          const isMine = senderOf(msg) === user.id;
          return (
            <div key={msg.id} className={cn("flex gap-2", isMine ? "flex-row-reverse" : "")}>
              {!isMine && (
                <UserAvatar
                  name={msg.user_name}
                  avatar_url={avatars[senderOf(msg)]}
                  characterId={msg.user_avatar || memberAvatars[senderOf(msg)]}
                  size="sm"
                />
              )}
              <div className={cn("max-w-[75%]")}>
                {!isMine && (
                  <p className="text-xs text-muted-foreground mb-1 ml-1 flex items-center gap-1">
                    {msg.user_name}
                    {verifiedIds.has(senderOf(msg)) && <VerifiedBadge label="Email verified" />}
                  </p>
                )}
                {msg.type === "meetup" ? (
                  <MeetupMessageCard
                    msg={msg}
                    eventTitle={crew.event_title}
                    isMine={isMine}
                    photoUrl={signedUrls[msg.id]}
                    onView={() => setViewingMeetup(msg)}
                    onRespond={() => sendBody("On my way! 🏃")}
                    responding={sending}
                  />
                ) : msg.type === "text" ? (
                  <div
                    className={cn(
                      "px-3 py-2 text-sm",
                      isMine
                        ? "gradient-primary text-white rounded-2xl rounded-br-sm"
                        : "bg-card border border-border/50 rounded-2xl rounded-bl-sm"
                    )}
                  >
                    {msg.text}
                  </div>
                ) : (
                  <div className={cn("rounded-2xl overflow-hidden", msg._pending && "opacity-60")}>
                    {msg._preview || signedUrls[msg.id] ? (
                      <img src={msg._preview || signedUrls[msg.id]} alt="shared" className="max-w-full rounded-2xl max-h-60 object-cover" />
                    ) : (
                      <div className="w-40 h-40 bg-card rounded-2xl animate-pulse" />
                    )}
                  </div>
                )}
                <p className={cn("text-[11px] text-muted-foreground mt-1", isMine ? "text-right mr-1" : "ml-1")}>
                  {format(new Date(msg.created_date), "h:mm a")}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {closed ? (
        <div className="pt-3 border-t border-border/50">
          <p className="text-center text-xs text-muted-foreground py-2">
            This crew chat has closed. The crew, its chat and its meet-up pins are deleted after the event.
          </p>
        </div>
      ) : (
      <div className="flex items-center gap-2 pt-3 border-t border-border/50">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) sendImage(file);
            e.target.value = "";
          }}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) sendImage(file);
            e.target.value = "";
          }}
        />
        <button
          onClick={() => cameraInputRef.current?.click()}
          disabled={sending}
          className="p-2.5 rounded-xl bg-secondary text-muted-foreground hover:text-foreground transition-colors shrink-0"
          aria-label="Take a photo"
        >
          <Camera className="w-5 h-5" />
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={sending}
          className="p-2.5 rounded-xl bg-secondary text-muted-foreground hover:text-foreground transition-colors shrink-0"
          aria-label="Share a photo"
        >
          <ImageIcon className="w-5 h-5" />
        </button>
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendText()}
          placeholder="Message your crew..."
          disabled={sending}
          className="flex-1"
        />
        <Button
          onClick={sendText}
          disabled={sending || !text.trim()}
          size="icon"
          className="gradient-primary text-white border-0 shrink-0"
        >
          <Send className="w-4 h-4" />
        </Button>
      </div>
      )}

      <MeetupPointSheet
        open={!!viewingMeetup}
        msg={viewingMeetup}
        crew={crew}
        user={user}
        onClose={() => setViewingMeetup(null)}
        onShowOnMap={() => navigate(`/events/${crew.event_id}/map?crew=${crew.id}`)}
        onChanged={(updated) => {
          if (!updated) {
            setMessages((prev) => prev.filter((m) => m.id !== viewingMeetup?.id));
            setViewingMeetup(null);
            return;
          }
          setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
          setViewingMeetup(updated);
        }}
      />
    </div>
  );
}