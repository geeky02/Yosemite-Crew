"use client";
import React, { useCallback, useRef, useState } from "react";

interface Props {
  onFilesSelected: (files: File[]) => void;
  uploading?: boolean;
  maxFiles?: number;
  maxSizeMB?: number;
}

const ACCEPTED = [
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
];
const ACCEPTED_EXT = ".docx,.xlsx";

const UploadZone = ({ onFilesSelected, uploading, maxFiles = 10, maxSizeMB = 1 }: Props) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const validate = (rawFiles: File[]): { valid: File[]; errors: string[] } => {
    const errs: string[] = [];
    const valid: File[] = [];

    for (const f of rawFiles) {
      if (!ACCEPTED.includes(f.type)) {
        errs.push(`"${f.name}" — unsupported type (${f.type || "unknown"})`);
        continue;
      }
      if (f.size > maxSizeMB * 1024 * 1024) {
        errs.push(`"${f.name}" — max ${maxSizeMB} MB or less`);
        continue;
      }
      valid.push(f);
    }

    if (valid.length > maxFiles) {
      errs.push(`Maximum ${maxFiles} files per upload. First ${maxFiles} will be used.`);
      return { valid: valid.slice(0, maxFiles), errors: errs };
    }

    return { valid, errors: errs };
  };

  const handleFiles = useCallback(
    (rawFiles: FileList | null) => {
      if (!rawFiles || rawFiles.length === 0) return;
      const { valid, errors: errs } = validate(Array.from(rawFiles));
      setErrors(errs);
      if (valid.length > 0) onFilesSelected(valid);
    },
    [onFilesSelected],
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles],
  );

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => !uploading && inputRef.current?.click()}
        className="d-flex flex-column align-items-center justify-content-center gap-2 rounded-3"
        style={{
          border: `2px dashed ${dragging ? "#0d6efd" : "#ced4da"}`,
          background: dragging ? "#e8f0fe" : "#f8f9fa",
          minHeight: 180,
          cursor: uploading ? "not-allowed" : "pointer",
          transition: "all 0.2s ease",
          padding: "2rem",
        }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_EXT}
          className="d-none"
          onChange={(e) => handleFiles(e.target.files)}
          disabled={uploading}
        />
        {uploading ? (
          <>
            <div className="spinner-border text-primary" style={{ width: 36, height: 36 }} />
            <p className="mb-0 text-muted fw-semibold">Uploading…</p>
          </>
        ) : (
          <>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#6c757d" strokeWidth="1.5">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <p className="mb-0 fw-semibold text-dark" style={{ fontSize: "0.95rem" }}>
              {dragging ? "Drop files here" : "Click or drag & drop files"}
            </p>
            <p className="mb-0 text-muted" style={{ fontSize: "0.78rem" }}>
              DOCX, XLSX only · max {maxSizeMB} MB per file · up to {maxFiles} files
            </p>
          </>
        )}
      </div>

      {errors.length > 0 && (
        <div className="alert alert-warning mt-2 mb-0 py-2 px-3" style={{ fontSize: "0.82rem" }}>
          <strong>Validation issues:</strong>
          <ul className="mb-0 mt-1 ps-3">
            {errors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
};

export default UploadZone;
