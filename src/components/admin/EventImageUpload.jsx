import { useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";

// Uploads a poster or an event map into public storage, because both are shown
// to every app user, and hands the resulting URL back to the form.
export default function EventImageUpload({ label, hint, value, onChange, disabled }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await base44.integrations.Core.UploadPublicFile({ file });
      if (!res?.file_url) throw new Error("Upload failed");
      onChange(res.file_url);
    } catch (e) {
      setError("That file could not be uploaded. Try a JPG or PNG.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  return (
    <div>
      <p className="text-xs font-medium mb-1.5">{label}</p>
      {value ? (
        <div className="relative rounded-xl overflow-hidden border border-border/60">
          <Image src={value} alt={label} className="w-full h-32" fittingType="fill" />
          <Button
            type="button"
            size="icon"
            variant="secondary"
            className="absolute top-2 right-2 h-7 w-7"
            onClick={() => onChange("")}
            disabled={disabled}
          >
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      ) : (
        <label className="flex items-center justify-center gap-2 h-20 rounded-xl border border-dashed border-border bg-secondary/40 text-xs text-muted-foreground cursor-pointer hover:border-primary/60">
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}
          {uploading ? "Uploading…" : "Choose an image"}
          <input type="file" accept="image/*" className="hidden" onChange={handleFile} disabled={disabled || uploading} />
        </label>
      )}
      {hint && <p className="text-[11px] text-muted-foreground mt-1">{hint}</p>}
      {error && <p className="text-[11px] text-destructive mt-1">{error}</p>}
    </div>
  );
}