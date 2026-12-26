import type { VaultItemKind } from "../types/vault";

/**
 * Media import, direct capture, and on-device playback/conversion service.
 *
 * Supported media workflows:
 * - Take photos & record video straight into vault (never touches Camera Roll)
 * - Import from Photos, Files, drag & drop, and recursive folders with subfolders
 * - Export whole folders through native Share Sheet
 * - On-device playback/remux for MKV, WebM, AVI (via FFmpegKit -> MP4/HLS)
 * - Thumbnails for PDF, Office, iWork, animated GIF/WebP, and audio
 */
export const NATIVE_VIDEO_CONVERSION_EXTENSIONS = ["mkv", "webm", "avi"] as const;

export function requiresOnDeviceRemux(filename: string): boolean {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  return (NATIVE_VIDEO_CONVERSION_EXTENSIONS as readonly string[]).includes(ext);
}

export function inferItemKind(mimeType: string, filename: string): VaultItemKind {
  if (mimeType.startsWith("image/")) return "photo";
  if (mimeType.startsWith("video/") || requiresOnDeviceRemux(filename)) return "video";
  if (mimeType.startsWith("audio/")) return "audio";
  if (mimeType === "text/plain") return "note";
  return "document";
}
