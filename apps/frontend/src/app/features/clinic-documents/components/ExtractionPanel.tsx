"use client";
import React from "react";
import type { ExtractedData, ExtractedField } from "../types";
import { FIELD_LABELS, MANDATORY_FIELDS } from "../types";
import ConfidenceBadge from "./ConfidenceBadge";

interface Props {
  extractedData: ExtractedData;
  missingFields: string[];
}

function FieldRow({ label, field, isMandatory, isMissing }: {
  label: string;
  field?: ExtractedField;
  isMandatory: boolean;
  isMissing: boolean;
}) {
  if (isMissing) {
    return (
      <div
        className="d-flex align-items-start justify-content-between gap-2 p-2 rounded-2"
        style={{ background: "#fff3cd", border: "1px solid #ffc107" }}
      >
        <div>
          <p className="mb-0 fw-semibold" style={{ fontSize: "0.8rem", color: "#856404" }}>
            {label} {isMandatory && <span className="text-danger">*</span>}
          </p>
          <p className="mb-0 text-muted" style={{ fontSize: "0.82rem", fontStyle: "italic" }}>
            Not extracted
          </p>
        </div>
        <span className="badge bg-warning text-dark" style={{ fontSize: "0.68rem" }}>Missing</span>
      </div>
    );
  }

  if (!field) return null;

  return (
    <div
      className="p-2 rounded-2"
      style={{ background: "#f8f9fa", border: "1px solid #e9ecef" }}
    >
      <div className="d-flex justify-content-between align-items-start mb-1">
        <p className="mb-0 fw-semibold text-secondary" style={{ fontSize: "0.75rem" }}>
          {label} {isMandatory && <span className="text-danger">*</span>}
        </p>
        <ConfidenceBadge level={field.confidence} />
      </div>
      <p className="mb-0 fw-medium" style={{ fontSize: "0.88rem" }}>
        {field.value}
      </p>
      {field.originalValue && field.originalValue !== field.value && (
        <p className="mb-0 text-muted" style={{ fontSize: "0.72rem" }}>
          Original: <del>{field.originalValue}</del>
        </p>
      )}
    </div>
  );
}

const ExtractionPanel = ({ extractedData, missingFields }: Props) => {
  const mandatorySet = new Set(MANDATORY_FIELDS as string[]);
  const missingSet = new Set(missingFields);

  const mainFields = Object.entries(FIELD_LABELS).map(([key, label]) => ({
    key,
    label,
    field: (extractedData as Record<string, ExtractedField | undefined>)[key],
    isMandatory: mandatorySet.has(key),
    isMissing: missingSet.has(key),
  }));

  const additionalEntries = Object.entries(extractedData.additionalData ?? {});

  return (
    <div className="d-flex flex-column gap-2">
      <div className="d-flex align-items-center justify-content-between mb-1">
        <h6 className="mb-0 fw-bold" style={{ fontSize: "0.88rem" }}>Extracted Fields</h6>
        {missingFields.length > 0 ? (
          <span className="badge bg-warning text-dark" style={{ fontSize: "0.7rem" }}>
            {missingFields.length} field{missingFields.length !== 1 ? "s" : ""} missing
          </span>
        ) : (
          <span className="badge bg-success" style={{ fontSize: "0.7rem" }}>All fields found</span>
        )}
      </div>

      {mainFields.map(({ key, label, field, isMandatory, isMissing }) => (
        <FieldRow key={key} label={label} field={field} isMandatory={isMandatory} isMissing={isMissing} />
      ))}

      {additionalEntries.length > 0 && (
        <>
          <p className="mb-0 mt-2 fw-semibold text-secondary" style={{ fontSize: "0.78rem" }}>
            Additional Data
          </p>
          {additionalEntries.map(([key, field]) => (
            <FieldRow
              key={key}
              label={key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}
              field={field}
              isMandatory={false}
              isMissing={false}
            />
          ))}
        </>
      )}
    </div>
  );
};

export default ExtractionPanel;
