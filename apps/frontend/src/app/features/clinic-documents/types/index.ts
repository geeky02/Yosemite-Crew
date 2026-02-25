export type DocumentStatus = "uploaded" | "processing" | "needs_review" | "verified";
export type ConfidenceLevel = "low" | "medium" | "high";
export type VerificationResult = "approved" | "reupload_required";

export interface ExtractedField {
  value: string;
  confidence: ConfidenceLevel;
  originalValue?: string;
}

export interface ExtractedData {
  clinicName?: ExtractedField;
  licenseNumber?: ExtractedField;
  issueDate?: ExtractedField;
  expiryDate?: ExtractedField;
  address?: ExtractedField;
  notes?: ExtractedField;
  additionalData?: Record<string, ExtractedField>;
}

export interface VerifiedData {
  clinicName?: string;
  licenseNumber?: string;
  issueDate?: string;
  expiryDate?: string;
  address?: string;
  notes?: string;
  additionalData?: Record<string, string>;
}

export interface AuditEntry {
  action: string;
  userId: string;
  timestamp: string;
  details?: Record<string, unknown>;
}

export interface ClinicDocument {
  _id: string;
  organisationId: string;
  fileName: string;
  originalName: string;
  fileType: string;
  fileSize: number;
  status: DocumentStatus;
  extractedData?: ExtractedData;
  missingFields: string[];
  verifiedData?: VerifiedData;
  verificationResult?: VerificationResult;
  reviewedBy?: string;
  reviewedAt?: string;
  uploadedBy: string;
  auditTrail: AuditEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface ClinicDocumentListResponse {
  docs: ClinicDocument[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface ReviewPayload {
  verifiedData: VerifiedData;
  verificationResult: VerificationResult;
}

export const MANDATORY_FIELDS: (keyof VerifiedData)[] = [
  "clinicName",
  "licenseNumber",
  "expiryDate",
  "address",
];

export const FIELD_LABELS: Record<string, string> = {
  clinicName: "Clinic Name",
  licenseNumber: "Registration / License Number",
  issueDate: "Issue Date",
  expiryDate: "Expiry Date",
  address: "Address",
  notes: "Notes",
};

export const STATUS_CONFIG: Record<
  DocumentStatus,
  { label: string; color: string; bg: string }
> = {
  uploaded: { label: "Uploaded", color: "#6c757d", bg: "#f8f9fa" },
  processing: { label: "Processing", color: "#0d6efd", bg: "#cfe2ff" },
  needs_review: { label: "Needs Review", color: "#fd7e14", bg: "#fff3cd" },
  verified: { label: "Verified", color: "#198754", bg: "#d1e7dd" },
};

export const CONFIDENCE_CONFIG: Record<
  ConfidenceLevel,
  { label: string; color: string; bg: string }
> = {
  low: { label: "Low", color: "#dc3545", bg: "#f8d7da" },
  medium: { label: "Medium", color: "#fd7e14", bg: "#fff3cd" },
  high: { label: "High", color: "#198754", bg: "#d1e7dd" },
};
