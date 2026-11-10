import { AlertCircle, Camera, CheckCircle2, Image as ImageIcon, Loader2, RefreshCw, Trash2, UploadCloud } from "lucide-react";
import { type ChangeEvent, type DragEvent, useId, useRef, useState } from "react";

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

        // Simulate seamless progress to give smooth UX
        setUploadItems((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, progress: 80, dataUrl: compressedUrl } : item,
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
        <label htmlFor={inputId} className="block text-[14px] font-medium text-foreground">
          {label}
        </label>
        {multiple && (
          <span className="text-xs text-muted-foreground font-medium">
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
            "group relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-all duration-180 cursor-pointer select-none",
            isDragging
              ? "border-accent bg-accent/10"
              : "border-border hover:border-foreground/30 hover:bg-muted/40",
            disabled && "cursor-not-allowed opacity-60",
          )}
        >
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors group-hover:bg-accent/20 group-hover:text-accent-foreground">
            <UploadCloud className="h-5 w-5" />
          </div>
          <div className="text-sm font-semibold text-foreground">
            Click to upload <span className="font-normal text-muted-foreground">or drag and drop</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>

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
                className: "h-8 text-xs gap-1.5 bg-surface",
              })}
            >
              <Camera className="h-3.5 w-3.5 text-muted-foreground" />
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
              className="relative group overflow-hidden rounded-xl border border-border bg-surface p-2 transition-all hover:border-foreground/20"
            >
              {item.dataUrl ? (
                <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-muted flex items-center justify-center">
                  <img
                    src={item.dataUrl}
                    alt={item.name}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                  {item.status === "uploading" && (
                    <div className="absolute inset-0 bg-background/60 backdrop-blur-xs flex flex-col items-center justify-center gap-1.5 p-2">
                      <Loader2 className="h-5 w-5 animate-spin text-accent-foreground" />
                      <span className="text-xs font-semibold text-foreground">
                        {item.progress}%
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative aspect-square w-full rounded-lg bg-muted flex flex-col items-center justify-center p-3 text-center">
                  {item.status === "error" ? (
                    <AlertCircle className="h-6 w-6 text-destructive mb-1" />
                  ) : (
                    <ImageIcon className="h-6 w-6 text-muted-foreground mb-1" />
                  )}
                  <span className="text-[11px] font-medium text-foreground line-clamp-2">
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
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-destructive truncate max-w-full"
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
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    title="Remove image"
                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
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
