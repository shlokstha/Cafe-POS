import { useRef, useState } from "react";
import { FileText, ImagePlus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import { apiClient } from "@/lib/api-client";
import { toAppError } from "@/lib/api-error";
import type { ApiResponse } from "@/types/api";

interface UploadResult {
  url: string;
}

interface ImageUploadProps {
  value?: string | null;
  onChange: (url: string | null) => void;
  /** "image" for menu/logo pictures; "document" also accepts PDF receipts. */
  kind?: "image" | "document";
  label?: string;
}

export function ImageUpload({
  value,
  onChange,
  kind = "image",
  label = "Upload image",
}: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const accept =
    kind === "image"
      ? "image/jpeg,image/png,image/webp"
      : "image/jpeg,image/png,image/webp,application/pdf";

  const upload = async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    setUploading(true);
    try {
      const res = await apiClient.post<ApiResponse<UploadResult>>("/uploads", form, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 60_000,
      });
      onChange(res.data.data.url);
    } catch (err) {
      toast.error(toAppError(err).message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const isPdf = value?.toLowerCase().endsWith(".pdf");

  return (
    <div className="flex items-center gap-3">
      <div className="flex size-20 items-center justify-center overflow-hidden rounded-lg border border-dashed border-stone-300 bg-stone-50">
        {value ? (
          isPdf ? (
            <a
              href={value}
              target="_blank"
              rel="noreferrer"
              className="text-stone-500"
              aria-label="Open file"
            >
              <FileText className="size-8" />
            </a>
          ) : (
            <img src={value} alt="" className="size-full object-cover" />
          )
        ) : (
          <ImagePlus className="size-7 text-stone-400" aria-hidden />
        )}
      </div>
      <div className="flex flex-col gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }}
          aria-label={label}
        />
        <Button
          variant="outline"
          size="sm"
          loading={uploading}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="size-4" />
          {value ? "Replace" : label}
        </Button>
        {value && (
          <Button variant="ghost" size="sm" onClick={() => onChange(null)} className="text-red-600">
            <Trash2 className="size-4" />
            Remove
          </Button>
        )}
      </div>
    </div>
  );
}
