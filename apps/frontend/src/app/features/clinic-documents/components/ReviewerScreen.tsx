"use client";
import React, { useEffect, useState } from "react";
import type { ClinicDocument, ReviewPayload, VerifiedData } from "../types";
import { FIELD_LABELS, MANDATORY_FIELDS, CONFIDENCE_CONFIG } from "../types";
import ConfidenceBadge from "./ConfidenceBadge";

interface Props {
  doc: ClinicDocument;
  onSubmit: (payload: ReviewPayload) => Promise<void>;
  submitting?: boolean;
}

function EditableField({
  fieldKey,
  label,
  extracted,
  value,
  onChange,
  isMandatory,
  isMissing,
}: {
  fieldKey: string;
  label: string;
  extracted?: { value: string; confidence: "low" | "medium" | "high" };
  value: string;
  onChange: (v: string) => void;
  isMandatory: boolean;
  isMissing: boolean;
}) {
  const isEdited = extracted?.value !== value && value !== "";
  const isEmpty = !value.trim();

  return (
    <div
      className="p-3 rounded-3"
      style={{
        border: `1.5px solid ${isEmpty && isMandatory ? "#dc3545" : isEdited ? "#6f42c1" : "#dee2e6"}`,
        background: isMissing ? "#fffbf0" : "#fff",
        transition: "border-color 0.2s",
      }}
    >
      <div className="d-flex align-items-center justify-content-between mb-1">
        <label className="form-label mb-0 fw-semibold" style={{ fontSize: "0.8rem", color: "#495057" }}>
          {label}
          {isMandatory && <span className="text-danger ms-1">*</span>}
        </label>
        <div className="d-flex align-items-center gap-2">
          {extracted && <ConfidenceBadge level={extracted.confidence} />}
          {isMissing && (
            <span className="badge bg-warning text-dark" style={{ fontSize: "0.68rem" }}>
              Not extracted
            </span>
          )}
          {isEdited && (
            <span className="badge" style={{ background: "#6f42c1", fontSize: "0.68rem" }}>
              Edited
            </span>
          )}
        </div>
      </div>

      {extracted && (
        <p className="mb-1 text-muted" style={{ fontSize: "0.75rem" }}>
          Extracted: <span className="fw-medium text-dark">{extracted.value}</span>
        </p>
      )}

      <input
        type={fieldKey.includes("Date") ? "date" : "text"}
        className="form-control form-control-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={isMissing ? "Enter value manually" : `Correct ${label.toLowerCase()}`}
        style={{ fontSize: "0.88rem", borderColor: isEmpty && isMandatory ? "#dc3545" : undefined }}
      />

      {isEmpty && isMandatory && (
        <p className="mb-0 mt-1 text-danger" style={{ fontSize: "0.72rem" }}>
          This field is required
        </p>
      )}
    </div>
  );
}

const ReviewerScreen = ({ doc, onSubmit, submitting }: Props) => {
  const [form, setForm] = useState<VerifiedData>({});
  const [result, setResult] = useState<"approved" | "reupload_required" | "">("");
  const [formError, setFormError] = useState<string | null>(null);

  // Pre-fill with extracted values
  useEffect(() => {
    if (!doc.extractedData) return;
    const prefilled: VerifiedData = {};
    const e = doc.extractedData;
    if (e.clinicName?.value) prefilled.clinicName = e.clinicName.value;
    if (e.licenseNumber?.value) prefilled.licenseNumber = e.licenseNumber.value;
    if (e.issueDate?.value) prefilled.issueDate = e.issueDate.value;
    if (e.expiryDate?.value) prefilled.expiryDate = e.expiryDate.value;
    if (e.address?.value) prefilled.address = e.address.value;
    if (e.notes?.value) prefilled.notes = e.notes.value;
    setForm(prefilled);
  }, [doc._id]);

  const setField = (key: keyof VerifiedData, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async () => {
    setFormError(null);
    if (!result) { setFormError("Please select a verification result."); return; }

    const missing = MANDATORY_FIELDS.filter(
      (f) => !form[f]?.trim(),
    );
    if (missing.length > 0 && result === "approved") {
      setFormError(
        `Cannot approve: mandatory fields are empty — ${missing
          .map((f) => FIELD_LABELS[f])
          .join(", ")}`,
      );
      return;
    }

    await onSubmit({ verifiedData: form, verificationResult: result as "approved" | "reupload_required" });
  };

  const extracted = doc.extractedData ?? {};
  const missingSet = new Set(doc.missingFields);

  const isReadOnly = doc.status === "verified";

  return (
    <div className="d-flex flex-column gap-4">
      {/* Fields */}
      <div>
        <h6 className="fw-bold mb-3" style={{ fontSize: "0.9rem" }}>
          Review & Correct Extracted Fields
          {isReadOnly && (
            <span className="badge bg-success ms-2" style={{ fontSize: "0.7rem" }}>Read-only · Verified</span>
          )}
        </h6>

        <div className="d-flex flex-column gap-2">
          {Object.entries(FIELD_LABELS).map(([key, label]) => (
            <EditableField
              key={key}
              fieldKey={key}
              label={label}
              extracted={(extracted as Record<string, { value: string; confidence: "low" | "medium" | "high" } | undefined>)[key]}
              value={String(form[key as keyof VerifiedData] ?? "")}
              onChange={(v) => setField(key as keyof VerifiedData, v)}
              isMandatory={MANDATORY_FIELDS.includes(key as keyof VerifiedData)}
              isMissing={missingSet.has(key)}
            />
          ))}
        </div>
      </div>

      {/* Verification decision */}
      {!isReadOnly && (
        <div>
          <h6 className="fw-bold mb-2" style={{ fontSize: "0.9rem" }}>Verification Decision</h6>
          <div className="d-flex gap-3 flex-wrap">
            <div
              className="flex-grow-1 p-3 rounded-3 d-flex align-items-center gap-2"
              style={{
                border: `2px solid ${result === "approved" ? "#198754" : "#dee2e6"}`,
                cursor: "pointer",
                background: result === "approved" ? "#d1e7dd" : "#fff",
                transition: "all 0.15s",
              }}
              onClick={() => setResult("approved")}
            >
              <input
                type="radio"
                name="result"
                checked={result === "approved"}
                onChange={() => setResult("approved")}
                className="form-check-input mt-0"
                style={{ accentColor: "#198754" }}
              />
              <div>
                <p className="mb-0 fw-semibold" style={{ color: "#0f5132", fontSize: "0.88rem" }}>Approve</p>
                <p className="mb-0 text-muted" style={{ fontSize: "0.74rem" }}>Document is valid and complete</p>
              </div>
            </div>

            <div
              className="flex-grow-1 p-3 rounded-3 d-flex align-items-center gap-2"
              style={{
                border: `2px solid ${result === "reupload_required" ? "#dc3545" : "#dee2e6"}`,
                cursor: "pointer",
                background: result === "reupload_required" ? "#f8d7da" : "#fff",
                transition: "all 0.15s",
              }}
              onClick={() => setResult("reupload_required")}
            >
              <input
                type="radio"
                name="result"
                checked={result === "reupload_required"}
                onChange={() => setResult("reupload_required")}
                className="form-check-input mt-0"
                style={{ accentColor: "#dc3545" }}
              />
              <div>
                <p className="mb-0 fw-semibold" style={{ color: "#842029", fontSize: "0.88rem" }}>Request Re-upload</p>
                <p className="mb-0 text-muted" style={{ fontSize: "0.74rem" }}>Document needs to be resubmitted</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {isReadOnly && doc.verifiedData && (
        <div
          className="rounded-3 p-3"
          style={{
            background: doc.verificationResult === "approved" ? "#d1e7dd" : "#f8d7da",
            border: `1px solid ${doc.verificationResult === "approved" ? "#a3cfbb" : "#f1aeb5"}`,
          }}
        >
          <p className="mb-0 fw-bold" style={{ color: doc.verificationResult === "approved" ? "#0f5132" : "#842029" }}>
            {doc.verificationResult === "approved" ? "✓ Document Approved" : "✗ Re-upload Required"}
          </p>
          {doc.reviewedAt && (
            <p className="mb-0 text-muted" style={{ fontSize: "0.78rem" }}>
              Reviewed on {new Date(doc.reviewedAt).toLocaleString()}
            </p>
          )}
        </div>
      )}

      {formError && (
        <div className="alert alert-danger py-2 mb-0" style={{ fontSize: "0.82rem" }}>
          {formError}
        </div>
      )}

      {!isReadOnly && (
        <button
          className="btn btn-dark"
          onClick={handleSubmit}
          disabled={submitting || !result}
        >
          {submitting ? (
            <><span className="spinner-border spinner-border-sm me-2" />Submitting…</>
          ) : "Submit Review"}
        </button>
      )}
    </div>
  );
};

export default ReviewerScreen;
