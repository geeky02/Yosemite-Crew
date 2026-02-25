"use client";
import React from "react";
import type { DocumentStatus } from "../types";
import { STATUS_CONFIG } from "../types";

interface Props {
  status: DocumentStatus;
  size?: "sm" | "md";
}

const StatusBadge = ({ status, size = "md" }: Props) => {
  const cfg = STATUS_CONFIG[status];
  const fontSize = size === "sm" ? "0.7rem" : "0.78rem";

  return (
    <span
      className="d-inline-flex align-items-center gap-1 rounded-pill fw-semibold px-2 py-1"
      style={{ fontSize, color: cfg.color, background: cfg.bg, border: `1px solid ${cfg.color}30` }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: cfg.color,
          display: "inline-block",
          flexShrink: 0,
        }}
      />
      {cfg.label}
    </span>
  );
};

export default StatusBadge;
