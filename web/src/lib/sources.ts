// Source formats supported in slice 1 (PRD SRC-01). The rest of the PRD list is planned.
export const SUPPORTED_EXTENSIONS = ["pdf", "docx", "txt", "md", "csv"] as const;
export const PLANNED_EXTENSIONS: Record<string, string> = {
  xlsx: "Spreadsheets (XLSX) arrive in the next slice. Save it as CSV or PDF for now.",
  pptx: "Slides (PPTX) arrive in the next slice. Export them as PDF for now.",
  mp3: "Audio transcription arrives in the next slice. Paste a transcript for now.",
  m4a: "Audio transcription arrives in the next slice. Paste a transcript for now.",
  wav: "Audio transcription arrives in the next slice. Paste a transcript for now.",
};
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export function extensionOf(name: string) {
  const i = name.lastIndexOf(".");
  return i === -1 ? "" : name.slice(i + 1).toLowerCase();
}

export function checkFile(file: { name: string; size: number }): string | null {
  const ext = extensionOf(file.name);
  if (PLANNED_EXTENSIONS[ext]) return PLANNED_EXTENSIONS[ext];
  if (!(SUPPORTED_EXTENSIONS as readonly string[]).includes(ext)) return `${ext ? ext.toUpperCase() : "This file type"} isn't supported. Use PDF, DOCX, TXT, MD or CSV.`;
  if (file.size > MAX_FILE_BYTES) return "This file is over 50 MB. Split it or export a smaller version.";
  if (file.size === 0) return "This file is empty.";
  return null;
}
