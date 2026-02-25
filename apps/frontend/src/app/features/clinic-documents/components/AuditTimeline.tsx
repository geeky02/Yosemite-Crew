"use client";
import React from "react";
import type { AuditEntry } from "../types";

const ACTION_META: Record<string, { label: string; color: string; icon: string }> = {
  uploaded: { label: "Document Uploaded", color: "#6c757d", icon: "📁" },
  extraction_started: { label: "Extraction Started", color: "#0d6efd", icon: "⚙️" },
  extraction_completed: { label: "Extraction Completed", color: "#198754", icon: "✅" },
  reviewed: { label: "Reviewer Verified", color: "#6f42c1", icon: "🔍" },
};

function getActionMeta(action: string) {
  return ACTION_META[action] ?? { label: action, color: "#6c757d", icon: "•" };
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

interface Props {
  entries: AuditEntry[];
}

const AuditTimeline = ({ entries }: Props) => {
  if (entries.length === 0) {
    return <p className="text-muted" style={{ fontSize: "0.85rem" }}>No audit history yet.</p>;
  }

  const sorted = [...entries].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );

  return (
    <div className="d-flex flex-column gap-0" style={{ position: "relative" }}>
      {sorted.map((entry, i) => {
        const meta = getActionMeta(entry.action);
        const isLast = i === sorted.length - 1;

        return (
          <div key={i} className="d-flex gap-3" style={{ position: "relative" }}>
            {/* Vertical line */}
            {!isLast && (
              <div
                style={{
                  position: "absolute",
                  left: 16,
                  top: 36,
                  bottom: 0,
                  width: 2,
                  background: "#dee2e6",
                  zIndex: 0,
                }}
              />
            )}

            {/* Icon */}
            <div
              className="d-flex align-items-center justify-content-center flex-shrink-0 rounded-circle"
              style={{
                width: 32,
                height: 32,
                background: `${meta.color}15`,
                border: `2px solid ${meta.color}40`,
                fontSize: "0.9rem",
                zIndex: 1,
                marginTop: 4,
              }}
            >
              {meta.icon}
            </div>

            {/* Content */}
            <div className="pb-4 flex-grow-1">
              <p className="mb-0 fw-semibold" style={{ fontSize: "0.85rem", color: meta.color }}>
                {meta.label}
              </p>
              <p className="mb-1 text-muted" style={{ fontSize: "0.75rem" }}>
                {formatDateTime(entry.timestamp)} · by{" "}
                <span className="fw-medium">{entry.userId === "system" ? "System" : entry.userId}</span>
              </p>
              {entry.details && Object.keys(entry.details).length > 0 && (
                <div
                  className="rounded-2 px-2 py-1"
                  style={{ background: "#f8f9fa", fontSize: "0.73rem", color: "#495057" }}
                >
                  {Object.entries(entry.details).map(([k, v]) => (
                    <div key={k}>
                      <span className="fw-semibold">{k}:</span>{" "}
                      {Array.isArray(v) ? v.join(", ") || "none" : String(v)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default AuditTimeline;
