import { useMemo, useState } from "react";
import { Check, Loader2, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import UserAvatar from "@/components/UserAvatar";
import { useAuth } from "@/lib/AuthContext";
import { savedAccounts, switchToAccount } from "@/lib/accountSwitcher";
import { cn } from "@/lib/utils";

export default function AccountSwitcherDialog({ open, onOpenChange }) {
  const { user, logout } = useAuth();
  const accounts = useMemo(() => (open ? savedAccounts() : []), [open]);
  const [switchingId, setSwitchingId] = useState(null);

  const handlePick = (account) => {
    if (account.id === user?.id) {
      onOpenChange(false);
      return;
    }
    setSwitchingId(account.id);
    switchToAccount(account.id);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-2xl">
        <DialogHeader>
          <DialogTitle>Your accounts</DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          {accounts.map((account) => {
            const isCurrent = account.id === user?.id;
            return (
              <button
                key={account.id}
                type="button"
                onClick={() => handlePick(account)}
                className={cn(
                  "w-full flex items-center gap-3 rounded-xl border p-3 text-left transition-colors",
                  isCurrent
                    ? "border-primary/40 bg-primary/10"
                    : "border-border/50 bg-secondary/40 hover:bg-secondary"
                )}
              >
                <UserAvatar name={account.name} characterId={account.characterId} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{account.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{account.email}</p>
                  <p className="text-[10px] uppercase tracking-wide text-primary/80">
                    {account.role === "admin" ? "Admin" : "Member"}
                  </p>
                </div>
                {switchingId === account.id ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                ) : isCurrent ? (
                  <Check className="w-4 h-4 text-primary" />
                ) : null}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => logout()}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-border/60 p-3 text-sm text-muted-foreground hover:text-foreground"
        >
          <Plus className="w-4 h-4" />
          Sign in to another account
        </button>

        <p className="text-[10px] leading-relaxed text-muted-foreground">
          Only each account's name and email are kept on this device. Picking one signs this
          account out and asks for that account's password, so no session is left behind.
        </p>
      </DialogContent>
    </Dialog>
  );
}