"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ProtectedRoute from "@/app/ui/layout/guards/ProtectedRoute";
import ReviewerScreen from "../components/ReviewerScreen";
import ExtractionPanel from "../components/ExtractionPanel";
import AuditTimeline from "../components/AuditTimeline";
import StatusBadge from "../components/StatusBadge";
import { useClinicDocument } from "../hooks/useClinicDocuments";
import { ClinicDocumentService } from "../services/clinicDocumentService";
import type { ReviewPayload } from "../types";

interface Props {
  documentId: string;
}

function FilePreview({ doc }: { doc: { _id: string; fileType: string; originalName: string } }) {
  const url = ClinicDocumentService.getFileUrl(doc._id);
  const isPdf = doc.fileType === "application/pdf";
  const isImage = doc.fileType.startsWith("image/");

  if (isPdf) {
    return (
      <iframe
        src={url}
        title={doc.originalName}
        className="w-100 rounded-3 border"
        style={{ height: "600px", minHeight: 400 }}
      />
    );
  }
  if (isImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={doc.originalName}
        className="img-fluid rounded-3 border w-100"
        style={{ maxHeight: 600, objectFit: "contain", background: "#f8f9fa" }}
      />
    );
  }
  return (
    <div
      className="d-flex flex-column align-items-center justify-content-center rounded-3 border"
      style={{ height: 200, background: "#f8f9fa" }}
    >
      <p className="text-muted mb-2" style={{ fontSize: "0.88rem" }}>Preview not available</p>
      <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary">
        Download File
      </a>
    </div>
  );
}

const ReviewPageContent = ({ documentId }: Props) => {
  const router = useRouter();
  const { doc, refresh, submitReview } = useClinicDocument(documentId);
  const [loading, setLoading] = useState(!doc);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"review" | "extraction" | "audit">("review");

  useEffect(() => {
    if (!doc) {
      setLoading(true);
      refresh().finally(() => setLoading(false));
    }
  }, [documentId]);

  const handleSubmit = async (payload: ReviewPayload) => {
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await submitReview(payload);
      setSuccess(
        payload.verificationResult === "approved"
          ? "Document approved successfully."
          : "Re-upload requested. Document marked for resubmission.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: 300 }}>
        <div className="spinner-border text-secondary" />
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="text-center py-5">
        <p className="text-danger">Document not found.</p>
        <Link href="/documents" className="btn btn-outline-secondary btn-sm">← Back</Link>
      </div>
    );
  }

  if (doc.status === "uploaded") {
    return (
      <div className="text-center py-5">
        <p className="text-muted">This document has not been extracted yet.</p>
        <Link href="/documents" className="btn btn-primary btn-sm">← Back to Documents</Link>
      </div>
    );
  }

  if (doc.status === "processing") {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary mb-3" />
        <p className="text-muted">Extraction in progress…</p>
        <button className="btn btn-outline-secondary btn-sm" onClick={() => refresh()}>
          Check status
        </button>
      </div>
    );
  }

  const tabs = [
    { key: "review", label: "Review & Verify" },
    { key: "extraction", label: "Raw Extraction" },
    { key: "audit", label: "Audit Timeline" },
  ] as const;

  return (
    <div className="flex flex-col gap-4 px-3! py-3! sm:px-12! lg:px-[60px]! sm:py-12!">
      {/* Header */}
      <div className="d-flex align-items-start gap-3 flex-wrap">
        <Link href="/documents" className="btn btn-outline-secondary btn-sm" style={{ fontSize: "0.78rem" }}>
          ← Back
        </Link>
        <div className="flex-grow-1">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <h5 className="mb-0 fw-bold">{doc.originalName}</h5>
            <StatusBadge status={doc.status} />
          </div>
          <p className="mb-0 text-muted" style={{ fontSize: "0.8rem" }}>
            Uploaded {new Date(doc.createdAt).toLocaleString()} · {(doc.fileSize / 1024).toFixed(1)} KB
          </p>
        </div>
      </div>

      {success && (
        <div className="alert alert-success py-2 mb-0" style={{ fontSize: "0.85rem" }}>
          ✓ {success}
        </div>
      )}
      {error && (
        <div className="alert alert-danger py-2 mb-0" style={{ fontSize: "0.85rem" }}>
          {error}
        </div>
      )}

      {/* Two-column layout */}
      <div className="row g-4">
        {/* Left: file preview */}
        <div className="col-12 col-lg-6">
          <div className="card border-0 shadow-sm p-3" style={{ borderRadius: 14 }}>
            <h6 className="fw-bold mb-3" style={{ fontSize: "0.88rem" }}>Document Preview</h6>
            <FilePreview doc={doc} />
          </div>
        </div>

        {/* Right: tabs */}
        <div className="col-12 col-lg-6">
          <div className="card border-0 shadow-sm p-3" style={{ borderRadius: 14 }}>
            {/* Tab nav */}
            <ul className="nav nav-tabs border-bottom mb-3" style={{ fontSize: "0.82rem" }}>
              {tabs.map((t) => (
                <li key={t.key} className="nav-item">
                  <button
                    className={`nav-link py-1 px-3 ${activeTab === t.key ? "active fw-semibold" : "text-muted"}`}
                    onClick={() => setActiveTab(t.key)}
                  >
                    {t.label}
                  </button>
                </li>
              ))}
            </ul>

            <div style={{ overflowY: "auto", maxHeight: 600 }}>
              {activeTab === "review" && doc.extractedData && (
                <ReviewerScreen doc={doc} onSubmit={handleSubmit} submitting={submitting} />
              )}

              {activeTab === "review" && !doc.extractedData && (
                <p className="text-muted" style={{ fontSize: "0.88rem" }}>
                  No extraction data available.
                </p>
              )}

              {activeTab === "extraction" && doc.extractedData && (
                <ExtractionPanel
                  extractedData={doc.extractedData}
                  missingFields={doc.missingFields}
                />
              )}

              {activeTab === "audit" && (
                <AuditTimeline entries={doc.auditTrail} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ReviewPage = ({ documentId }: Props) => (
  <ProtectedRoute>
    <ReviewPageContent documentId={documentId} />
  </ProtectedRoute>
);

export default ReviewPage;
