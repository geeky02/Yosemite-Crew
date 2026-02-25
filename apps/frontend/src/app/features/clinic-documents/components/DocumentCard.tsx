"use client";
import React from "react";
import Link from "next/link";
import type { ClinicDocument } from "../types";
import StatusBadge from "./StatusBadge";
interface Props {
  doc: ClinicDocument;
  onExtract?: (id: string) => void;
  onDelete?: (id: string) => void;
  extracting?: boolean;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric", month: "short", day: "numeric",
  });
}

function FileIcon({ type }: { type: string }) {
  const isPdf = type === "application/pdf";
  const isImg = type.startsWith("image/");
  const color = isPdf ? "#dc3545" : isImg ? "#198754" : "#0d6efd";
  const label = isPdf ? "PDF" : isImg ? "IMG" : "DOC";
  return (
    <div
      className="d-flex align-items-center justify-content-center rounded-2 fw-bold"
      style={{ width: 44, height: 44, background: `${color}15`, color, fontSize: "0.7rem", flexShrink: 0 }}
    >
      {label}
    </div>
  );
}

const DocumentCard = ({ doc, onExtract, onDelete, extracting }: Props) => {
  const canExtract = doc.status === "uploaded";
  const canReview = doc.status === "needs_review";
  const isProcessing = doc.status === "processing";

  return (
    <div
      className="card border-0 shadow-sm h-100"
      style={{ borderRadius: 12, transition: "box-shadow 0.2s" }}
    >
      <div className="card-body d-flex flex-column gap-3 p-3">
        {/* Header */}
        <div className="d-flex align-items-start gap-2">
          <FileIcon type={doc.fileType} />
          <div className="flex-grow-1 overflow-hidden">
            <p
              className="mb-0 fw-semibold text-truncate"
              style={{ fontSize: "0.88rem" }}
              title={doc.originalName}
            >
              {doc.originalName}
            </p>
            <p className="mb-0 text-muted" style={{ fontSize: "0.75rem" }}>
              {formatBytes(doc.fileSize)} · {formatDate(doc.createdAt)}
            </p>
          </div>
          <StatusBadge status={doc.status} size="sm" />
        </div>

        {/* Missing fields warning */}
        {doc.missingFields.length > 0 && (
          <div
            className="rounded-2 px-2 py-1"
            style={{ background: "#fff3cd", fontSize: "0.75rem", color: "#856404" }}
          >
            ⚠ Missing: {doc.missingFields.join(", ")}
          </div>
        )}

        {/* Verification result */}
        {doc.verificationResult && (
          <div
            className="rounded-2 px-2 py-1 fw-semibold"
            style={{
              background: doc.verificationResult === "approved" ? "#d1e7dd" : "#f8d7da",
              color: doc.verificationResult === "approved" ? "#0f5132" : "#842029",
              fontSize: "0.75rem",
            }}
          >
            {doc.verificationResult === "approved" ? "✓ Approved" : "✗ Re-upload Required"}
          </div>
        )}

        {/* Actions */}
        <div className="d-flex gap-2 flex-wrap mt-auto">
          {canExtract && (
            <button
              className="btn btn-sm btn-primary"
              style={{ fontSize: "0.78rem" }}
              onClick={() => onExtract?.(doc._id)}
              disabled={extracting}
            >
              {extracting ? (
                <><span className="spinner-border spinner-border-sm me-1" />Extracting…</>
              ) : "Extract Data"}
            </button>
          )}

          {isProcessing && (
            <span className="btn btn-sm btn-outline-secondary disabled" style={{ fontSize: "0.78rem" }}>
              <span className="spinner-border spinner-border-sm me-1" />Processing…
            </span>
          )}

          {canReview && (
            <Link
              href={`/documents/${doc._id}/review`}
              className="btn btn-sm btn-warning"
              style={{ fontSize: "0.78rem" }}
            >
              Review →
            </Link>
          )}

          {doc.status === "verified" && (
            <Link
              href={`/documents/${doc._id}/review`}
              className="btn btn-sm btn-outline-success"
              style={{ fontSize: "0.78rem" }}
            >
              View
            </Link>
          )}

          <button
            className="btn btn-sm btn-outline-danger ms-auto"
            style={{ fontSize: "0.78rem" }}
            onClick={() => onDelete?.(doc._id)}
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
};

export default DocumentCard;
