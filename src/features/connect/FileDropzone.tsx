import { type DragEvent, useId, useRef, useState } from 'react';

import { errorMessage } from '@/api/errors';

import { useUploadFiles } from './api';
import { ACCEPT_ATTR, type Rejection, validateFiles } from './fileValidation';

interface FileDropzoneProps {
  onUploaded: (jobIds: string[], label: string) => void;
}

export function FileDropzone({ onUploaded }: FileDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [rejected, setRejected] = useState<Rejection[]>([]);
  const upload = useUploadFiles();

  const handleFiles = (list: FileList | null) => {
    if (!list?.length || upload.isPending) return;
    const { accepted, rejected } = validateFiles(Array.from(list));
    setRejected(rejected);
    if (!accepted.length) return;
    upload.mutate(accepted, {
      onSuccess: ({ jobs }) =>
        onUploaded(
          jobs.map((j) => j.id),
          accepted.length === 1 ? accepted[0]!.name : `${accepted.length} files`,
        ),
    });
    if (inputRef.current) inputRef.current.value = '';
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  return (
    <div className="connect-card card">
      <h2>Upload files</h2>
      <p className="muted">GPX or FIT exports from any device or app. Gzipped files work too.</p>

      <div
        className={`dropzone${dragging ? ' dropzone--active' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple
          accept={ACCEPT_ATTR}
          className="visually-hidden"
          onChange={(e) => handleFiles(e.target.files)}
          disabled={upload.isPending}
        />
        {upload.isPending ? (
          <div className="dropzone__busy" role="status">
            <div className="spinner" /> Uploading…
          </div>
        ) : (
          <>
            <p className="dropzone__hint">
              <span className="dropzone__hint--pointer">Drag rides here, or </span>
              <label htmlFor={inputId} className="dropzone__browse">
                choose files
              </label>
            </p>
            <p className="field-hint">.gpx · .fit · .gz — up to 100 per upload</p>
          </>
        )}
      </div>

      {upload.isError && (
        <p className="alert alert--error" role="alert">
          {errorMessage(upload.error)}
        </p>
      )}
      {rejected.length > 0 && (
        <div className="alert" role="status">
          <strong>Skipped {rejected.length === 1 ? '1 file' : `${rejected.length} files`}:</strong>
          <ul className="rejections">
            {rejected.slice(0, 5).map(({ file, reason }) => (
              <li key={file.name + file.size}>
                {file.name} — {reason}
              </li>
            ))}
            {rejected.length > 5 && <li>…and {rejected.length - 5} more</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
