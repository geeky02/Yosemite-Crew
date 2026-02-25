"use client";
import React, { useState } from "react";
import type { ClinicDocument, DocumentStatus } from "../types";
import DocumentCard from "./DocumentCard";

interface Props {
  documents: ClinicDocument[];
  isLoading: boolean;
  onExtract: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const STATUS_FILTERS: { label: string; value: string }[] = [
  { label: "All", value: "all" },
  { label: "Uploaded", value: "uploaded" },
  { label: "Processing", value: "processing" },
  { label: "Needs Review", value: "needs_review" },
  { label: "Verified", value: "verified" },
];

const DocumentList = ({ documents, isLoading, onExtract, onDelete }: Props) => {
  const [statusFilter, setStatusFilter] = useState("all");
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered =
    statusFilter === "all"
      ? documents
      : documents.filter((d) => d.status === statusFilter);

  const handleExtract = async (id: string) => {
    setExtractingId(id);
    try { await onExtract(id); } finally { setExtractingId(null); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this document? This cannot be undone.")) return;
    setDeletingId(id);
    try { await onDelete(id); } finally { setDeletingId(null); }
  };

  return (
    <div>
      {/* Filter tabs */}
      <div className="d-flex gap-2 flex-wrap mb-3">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            className={`btn btn-sm ${statusFilter === f.value ? "btn-dark" : "btn-outline-secondary"}`}
            style={{ fontSize: "0.78rem", borderRadius: 20 }}
            onClick={() => setStatusFilter(f.value)}
          >
            {f.label}
            {f.value !== "all" && (
              <span
                className="ms-1 badge rounded-pill"
                style={{
                  background: statusFilter === f.value ? "#fff" : "#6c757d",
                  color: statusFilter === f.value ? "#000" : "#fff",
                  fontSize: "0.65rem",
                }}
              >
                {documents.filter((d) => d.status === f.value).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Cards */}
      {isLoading ? (
        <div className="d-flex justify-content-center py-5">
          <div className="spinner-border text-secondary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center text-muted py-5">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" className="mb-3 d-block mx-auto opacity-50">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
          <p className="mb-0">No documents{statusFilter !== "all" ? ` with status "${statusFilter}"` : ""}</p>
        </div>
      ) : (
        <div className="row g-3">
          {filtered.map((doc) => (
            <div key={doc._id} className="col-12 col-sm-6 col-xl-4">
              <DocumentCard
                doc={doc}
                onExtract={handleExtract}
                onDelete={handleDelete}
                extracting={extractingId === doc._id}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default DocumentList;
