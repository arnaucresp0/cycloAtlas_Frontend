import { config } from '@/config/env';

export const ACCEPTED_EXTENSIONS = ['.gpx', '.fit', '.gpx.gz', '.fit.gz'] as const;
/** For <input accept>: browsers match the last extension, so `.gz` covers both archives. */
export const ACCEPT_ATTR = '.gpx,.fit,.gz,application/gpx+xml';

export interface Rejection {
  file: File;
  reason: string;
}

function formatMb(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/** Splits picked files into ones the API will accept and ones to report back right away. */
export function validateFiles(
  files: File[],
  limits: { maxBytes: number; maxFiles: number } = {
    maxBytes: config.maxUploadBytes,
    maxFiles: config.maxFilesPerUpload,
  },
): { accepted: File[]; rejected: Rejection[] } {
  const accepted: File[] = [];
  const rejected: Rejection[] = [];
  for (const file of files) {
    const name = file.name.toLowerCase();
    if (!ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext))) {
      rejected.push({ file, reason: 'Not a GPX or FIT file' });
    } else if (file.size === 0) {
      rejected.push({ file, reason: 'Empty file' });
    } else if (file.size > limits.maxBytes) {
      rejected.push({ file, reason: `Larger than ${formatMb(limits.maxBytes)}` });
    } else if (accepted.length >= limits.maxFiles) {
      rejected.push({ file, reason: `Only ${limits.maxFiles} files per upload` });
    } else {
      accepted.push(file);
    }
  }
  return { accepted, rejected };
}
