import type { Capabilities } from "@/lib/api";

const BYTES_PER_MB = 1024 * 1024;

export class UploadBatch {
  readonly files: readonly File[];
  readonly skipped: number;

  constructor(private readonly selection: readonly File[]) {
    this.files = selection.filter(
      (file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"),
    );
    this.skipped = selection.length - this.files.length;
  }

  get folderName(): string | undefined {
    const path = this.selection.find((file) => file.webkitRelativePath)?.webkitRelativePath;
    return path?.split("/")[0];
  }

  validate(limits: Capabilities | undefined): string | null {
    if (this.files.length === 0) return "Only PDF files can be uploaded.";
    if (!limits) return null;
    const oversized = this.files.find((file) => file.size > limits.max_upload_mb * BYTES_PER_MB);
    return oversized
      ? `${oversized.name} is larger than the ${limits.max_upload_mb} MB limit.`
      : null;
  }
}
