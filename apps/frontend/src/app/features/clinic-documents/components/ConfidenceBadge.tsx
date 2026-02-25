"use client";
import React from "react";
import type { ConfidenceLevel } from "../types";
import { CONFIDENCE_CONFIG } from "../types";

const ConfidenceBadge = ({ level }: { level: ConfidenceLevel }) => {
  const cfg = CONFIDENCE_CONFIG[level];
  return (
    <span
      className="rounded-pill px-2 py-0 fw-semibold"
      style={{
        fontSize: "0.68rem",
        color: cfg.color,
        background: cfg.bg,
        border: `1px solid ${cfg.color}40`,
      }}
    >
      {cfg.label} confidence
    </span>
  );
};

export default ConfidenceBadge;
