import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { getDisplayName } from "@/lib/userUtils";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";

const VIBES = ["Energetic", "Chill", "Party", "Explorers", "First-Timers", "Music Lovers"];

export default function CreateCrewDialog({ open, onOpenChange, event, user, goingAs, onCreated }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [vibe, setVibe] = useState("Party");
  const [maxMembers, setMaxMembers] = useState(8);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { suspension } = useAuth();

  const handleCreate = async () => {
    if (suspension) {
      toast({
        title: "You can't create a crew right now",
        description: "Your account is suspended. See your profile for details.",
        variant: "destructive",
      });
      return;
    }
    if (!name.trim()) {
      toast({ title: "Give your crew a name", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const userName = getDisplayName(user);
      const crew = await base44.entities.Crew.create({
        name: name.trim(),
        event_id: event.id,
        event_title: event.title,
        event_date: event.date,
        event_image_url: event.image_url,
        description: description.trim(),
        vibe,
        max_members: maxMembers,
        status: "open",
        member_ids: [user.id],
        leader_id: user.id,
      });

      await base44.entities.CrewMembership.create({
        crew_id: crew.id,
        crew_name: crew.name,
        event_id: event.id,
        event_title: event.title,
        event_image_url: event.image_url,
        user_name: userName,
        user_avatar: user?.data?.character_avatar || null,
        status: "accepted",
        role: "leader",
        going_as: goingAs,
        crew_leader_id: user.id,
      });

      await base44.entities.ChatMessage.create({
        crew_id: crew.id,
        type: "system",
        text: `${userName} created this crew. Say hi! 👋`,
        members: [user.id],
      });

      toast({ title: "Crew created! 🎉", description: "Time to find some members." });
      onCreated?.(crew);
    } catch (err) {
      toast({ title: "Something went wrong", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">Create Your Crew</DialogTitle>
          <DialogDescription>For {event?.title}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="crew-name">Crew Name</Label>
            <Input
              id="crew-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Bassline Squad"
              maxLength={40}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="crew-desc">Description</Label>
            <Textarea
              id="crew-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What's the vibe? Who should join?"
              maxLength={200}
              rows={3}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Crew Vibe</Label>
            <div className="flex flex-wrap gap-2">
              {VIBES.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVibe(v)}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                    vibe === v
                      ? "gradient-primary text-white"
                      : "bg-secondary text-muted-foreground hover:text-foreground"
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="max-members">Max Members</Label>
            <Input
              id="max-members"
              type="number"
              min={2}
              max={20}
              value={maxMembers}
              onChange={(e) => setMaxMembers(Number(e.target.value))}
            />
          </div>
          <Button onClick={handleCreate} disabled={loading} className="w-full gradient-primary text-white border-0">
            {loading ? "Creating..." : "Create Crew"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}