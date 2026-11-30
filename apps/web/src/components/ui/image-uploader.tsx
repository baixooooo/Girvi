import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { type ChangeEvent, type DragEvent, useId, useRef, useState } from "react";

import { apiClient } from "../../lib/api-client.js";
import { cn } from "../../lib/utils.js";
import { buttonVariants } from "./button.js";

export interface ImageUploaderProps {
  label?: string;
  description?: string;
  value?: string | string[];
  onChange?: (value: string | string[]) => void;
  multiple?: boolean;
  maxFiles?: number;
  maxSizeMB?: number;
  acceptedFormats?: string[];
  className?: string;
  disabled?: boolean;
  shopId?: string;
  target?: "collateral";
}

export interface UploadFileItem {
  id: string;
  name: string;
  size: number;
  dataUrl: string;
  status: "idle" | "uploading" | "success" | "error";
  progress: number;
  errorMessage?: string;
}

/**
 * Compresses an image client-side to ensure efficient payload and thumbnail generation.
 */
async function compressImageFile(file: File, maxWidth = 1200, quality = 0.85): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/jpeg", quality);
        resolve(compressed);
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function ImageUploader({
  label = "Upload image",
  description = "PNG, JPG or WebP up to 5MB",
  value,
  onChange,
  multiple = false,
  maxFiles = 6,
  maxSizeMB = 5,
  acceptedFormats = ["image/jpeg", "image/png", "image/webp"],
  className,
  disabled = false,
  shopId,
  target = "collateral",
}: ImageUploaderProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadItems, setUploadItems] = useState<UploadFileItem[]>(() => {
    if (!value) return [];
    if (Array.isArray(value)) {
      return value.map((url, i) => ({
        id: `init_${i}`,
        name: `Image ${i + 1}`,
        size: 0,
        dataUrl: url,
        status: "success",
        progress: 100,
      }));
    }
    return [
      {
        id: "init_0",
        name: "Profile photo",
        size: 0,
        dataUrl: value,
        status: "success",
        progress: 100,
      },
    ];
  });

  const notifyChange = (items: UploadFileItem[]) => {
    if (!onChange) return;
    const successfulUrls = items
      .filter((item) => item.status === "success" && item.dataUrl)
      .map((item) => item.dataUrl);

    if (multiple) {
      onChange(successfulUrls);
    } else {
      onChange(successfulUrls[0] || "");
    }
  };

  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (!fileArray.length) return;

    const remainingSlots = multiple ? maxFiles - uploadItems.length : 1;
    if (remainingSlots <= 0) return;

    const filesToProcess = fileArray.slice(0, remainingSlots);

    for (const file of filesToProcess) {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      // Validation 1: Format
      if (!acceptedFormats.includes(file.type)) {
        const errorItem: UploadFileItem = {
          id,
          name: file.name,
          size: file.size,
          dataUrl: "",
          status: "error",
          progress: 0,
          errorMessage: "Format not supported (JPG, PNG, WebP allowed)",
        };
        setUploadItems((prev) => {
          const updated = multiple ? [...prev, errorItem] : [errorItem];
          return updated;
        });
        continue;
      }

      // Validation 2: Size
      if (file.size > maxSizeMB * 1024 * 1024) {
        const errorItem: UploadFileItem = {
          id,
          name: file.name,
          size: file.size,
          dataUrl: "",
          status: "error",
          progress: 0,
          errorMessage: `File exceeds ${maxSizeMB}MB limit`,
        };
        setUploadItems((prev) => {
          const updated = multiple ? [...prev, errorItem] : [errorItem];
          return updated;
        });
        continue;
      }

      // Add item in uploading state
      const newItem: UploadFileItem = {
        id,
        name: file.name,
        size: file.size,
        dataUrl: "",
        status: "uploading",
        progress: 20,
      };

      setUploadItems((prev) => (multiple ? [...prev, newItem] : [newItem]));

      try {
        // Compress & generate optimized thumbnail
        const compressedUrl = await compressImageFile(file);

        let finalUrl = compressedUrl;

        // If shopId and target are available, attempt signed Cloudinary upload
        if (shopId && target === "collateral") {
          try {
            const sigRes = await apiClient.post<{
              mode: "cloudinary" | "mock";
              uploadUrl: string;
              signature?: string;
              timestamp?: number;
              apiKey?: string;
              folder?: string;
            }>(`/api/v1/shops/${encodeURIComponent(shopId)}/uploads/sign`, { target });

            if (sigRes.data.mode === "cloudinary" && sigRes.data.signature) {
              const formData = new FormData();
              formData.append("file", file);
              formData.append("api_key", sigRes.data.apiKey || "");
              formData.append("timestamp", String(sigRes.data.timestamp || ""));
              formData.append("signature", sigRes.data.signature);
              formData.append("folder", sigRes.data.folder || "");

              const cdnUpload = await fetch(sigRes.data.uploadUrl, {
                method: "POST",
                body: formData,
              });

              if (cdnUpload.ok) {
                const cdnData = await cdnUpload.json();
                if (cdnData.secure_url) {
                  finalUrl = cdnData.secure_url;
                }
              }
            }
          } catch {
            // Fallback cleanly to compressed data URL if upload signature fails or is offline
          }
        }

        // Simulate seamless progress to give smooth UX
        setUploadItems((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, progress: 80, dataUrl: finalUrl } : item,
          ),
        );

        setTimeout(() => {
          setUploadItems((prev) => {
            const updated = prev.map((item) =>
              item.id === id ? { ...item, progress: 100, status: "success" as const } : item,
            );
            notifyChange(updated);
            return updated;
          });
        }, 150);
      } catch {
        setUploadItems((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: "error",
                  errorMessage: "Failed to process image. Please retry.",
                }
              : item,
          ),
        );
      }
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (disabled) return;
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    if (e.dataTransfer.files) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleFileInput = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void processFiles(e.target.files);
      e.target.value = "";
    }
  };

  const removeItem = (id: string) => {
    setUploadItems((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      notifyChange(updated);
      return updated;
    });
  };

  const retryItem = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <label htmlFor={inputId} className="text-foreground block text-[14px] font-medium">
          {label}
        </label>
        {multiple && (
          <span className="text-muted-foreground text-xs font-medium">
            {uploadItems.length} / {maxFiles} max
          </span>
        )}
      </div>

      {/* Hidden inputs */}
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept={acceptedFormats.join(",")}
        multiple={multiple}
        disabled={disabled}
        onChange={handleFileInput}
        className="sr-only"
        aria-label={label}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        disabled={disabled}
        onChange={handleFileInput}
        className="sr-only"
        aria-label="Capture with camera"
      />

      {/* Dropzone Area */}
      {(!uploadItems.length || multiple) && uploadItems.length < maxFiles && (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !disabled && fileInputRef.current?.click()}
          className={cn(
            "duration-180 group relative flex cursor-pointer select-none flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-all",
            isDragging
              ? "border-accent bg-accent/10"
              : "border-border hover:border-foreground/30 hover:bg-muted/40",
            disabled && "cursor-not-allowed opacity-60",
          )}
        >
          <div className="bg-muted text-muted-foreground group-hover:bg-accent/20 group-hover:text-accent-foreground mb-2 flex h-10 w-10 items-center justify-center rounded-full transition-colors">
            <UploadCloud className="h-5 w-5" />
          </div>
          <div className="text-foreground text-sm font-semibold">
            Click to upload{" "}
            <span className="text-muted-foreground font-normal">or drag and drop</span>
          </div>
          <p className="text-muted-foreground mt-1 text-xs">{description}</p>

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={(e) => {
                e.stopPropagation();
                cameraInputRef.current?.click();
              }}
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "bg-surface h-8 gap-1.5 text-xs",
              })}
            >
              <Camera className="text-muted-foreground h-3.5 w-3.5" />
              Capture camera
            </button>
          </div>
        </div>
      )}

      {/* Uploaded / Preview Items */}
      {uploadItems.length > 0 && (
        <div
          className={cn(
            "grid gap-2.5",
            multiple ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4" : "grid-cols-1",
          )}
        >
          {uploadItems.map((item) => (
            <div
              key={item.id}
              className="border-border bg-surface hover:border-foreground/20 group relative overflow-hidden rounded-xl border p-2 transition-all"
            >
              {item.dataUrl ? (
                <div className="bg-muted relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg">
                  <img
                    src={item.dataUrl}
                    alt={item.name}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                  {item.status === "uploading" && (
                    <div className="bg-background/60 backdrop-blur-xs absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2">
                      <Loader2 className="text-accent-foreground h-5 w-5 animate-spin" />
                      <span className="text-foreground text-xs font-semibold">
                        {item.progress}%
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-muted relative flex aspect-square w-full flex-col items-center justify-center rounded-lg p-3 text-center">
                  {item.status === "error" ? (
                    <AlertCircle className="text-destructive mb-1 h-6 w-6" />
                  ) : (
                    <ImageIcon className="text-muted-foreground mb-1 h-6 w-6" />
                  )}
                  <span className="text-foreground line-clamp-2 text-[11px] font-medium">
                    {item.name}
                  </span>
                </div>
              )}

              {/* Status and Action bar */}
              <div className="mt-2 flex items-center justify-between gap-1 px-1">
                <div className="min-w-0 flex-1">
                  {item.status === "success" && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                      <CheckCircle2 className="h-3 w-3" /> Ready
                    </span>
                  )}
                  {item.status === "error" && (
                    <span
                      title={item.errorMessage}
                      className="text-destructive inline-flex max-w-full items-center gap-1 truncate text-[11px] font-medium"
                    >
                      <AlertCircle className="h-3 w-3 shrink-0" /> {item.errorMessage || "Error"}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {item.status === "error" && (
                    <button
                      type="button"
                      onClick={() => retryItem()}
                      title="Retry upload"
                      className="text-muted-foreground hover:bg-muted hover:text-foreground rounded p-1"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    title="Remove image"
                    className="text-muted-foreground hover:bg-muted hover:text-destructive rounded p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
