"use client";
import React, { useState } from "react";
import ProtectedRoute from "@/app/ui/layout/guards/ProtectedRoute";
import UploadZone from "../components/UploadZone";
import DocumentList from "../components/DocumentList";
import { useClinicDocuments } from "../hooks/useClinicDocuments";

const DocumentCenter = () => {
  const { documents, isLoading, total, upload, triggerExtraction, deleteDoc, reload } =
    useClinicDocuments();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const handleFilesSelected = async (files: File[]) => {
    setUploadError(null);
    setUploadSuccess(null);
    setUploading(true);
    try {
      const docs = await upload(files);
      setUploadSuccess(
        `${docs.length} file${docs.length !== 1 ? "s" : ""} uploaded successfully. Click "Extract Data" to begin analysis.`,
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const counts = {
    uploaded: documents.filter((d) => d.status === "uploaded").length,
    processing: documents.filter((d) => d.status === "processing").length,
    needs_review: documents.filter((d) => d.status === "needs_review").length,
    verified: documents.filter((d) => d.status === "verified").length,
  };

  return (
    <div className="flex flex-col gap-6 px-3! py-3! sm:px-12! lg:px-[60px]! sm:py-12!">
      {/* Header */}
      <div>
        <div className="d-flex align-items-start justify-content-between flex-wrap gap-2">
          <div>
            <h4 className="mb-1 fw-bold" style={{ fontSize: "1.25rem" }}>
              Clinic Document Center
            </h4>
            <p className="mb-0 text-muted" style={{ fontSize: "0.88rem" }}>
              Upload clinic documents for automated field extraction and reviewer verification.
            </p>
          </div>
          <button
            className="btn btn-outline-secondary btn-sm"
            onClick={() => reload()}
            disabled={isLoading}
            style={{ fontSize: "0.8rem" }}
          >
            {isLoading ? <span className="spinner-border spinner-border-sm me-1" /> : "↻ "}
            Refresh
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="row g-3">
        {[
          { label: "Total", value: total, color: "#6c757d" },
          { label: "Needs Review", value: counts.needs_review, color: "#fd7e14" },
          { label: "Processing", value: counts.processing, color: "#0d6efd" },
          { label: "Verified", value: counts.verified, color: "#198754" },
        ].map((s) => (
          <div key={s.label} className="col-6 col-md-3">
            <div
              className="card border-0 text-center p-3"
              style={{ borderRadius: 12, background: `${s.color}10`, border: `1px solid ${s.color}20` }}
            >
              <p
                className="mb-0 fw-bold"
                style={{ fontSize: "1.6rem", color: s.color, lineHeight: 1 }}
              >
                {s.value}
              </p>
              <p className="mb-0 text-muted" style={{ fontSize: "0.75rem" }}>
                {s.label}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Upload zone */}
      <div className="card border-0 shadow-sm p-3 p-sm-4" style={{ borderRadius: 14 }}>
        <h6 className="fw-bold mb-3" style={{ fontSize: "0.9rem" }}>
          Upload Documents
        </h6>
        <UploadZone
          onFilesSelected={handleFilesSelected}
          uploading={uploading}
        />
        {uploadSuccess && (
          <div className="alert alert-success mt-3 mb-0 py-2 px-3" style={{ fontSize: "0.82rem" }}>
            ✓ {uploadSuccess}
          </div>
        )}
        {uploadError && (
          <div className="alert alert-danger mt-3 mb-0 py-2 px-3" style={{ fontSize: "0.82rem" }}>
            {uploadError}
          </div>
        )}
      </div>

      {/* Document list */}
      <div>
        <h6 className="fw-bold mb-3" style={{ fontSize: "0.9rem" }}>
          Documents ({total})
        </h6>
        <DocumentList
          documents={documents}
          isLoading={isLoading}
          onExtract={triggerExtraction}
          onDelete={deleteDoc}
        />
      </div>
    </div>
  );
};

const ProtectedDocumentCenter = () => (
  <ProtectedRoute>
    <DocumentCenter />
  </ProtectedRoute>
);

export default ProtectedDocumentCenter;
