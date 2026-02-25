import { Schema, model, HydratedDocument } from "mongoose";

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
  timestamp: Date;
  details?: Record<string, unknown>;
}

export interface ClinicDocumentMongo {
  organisationId: string;
  fileName: string;
  originalName: string;
  fileType: string;
  fileSize: number;
  localPath?: string;
  s3Key?: string;
  status: DocumentStatus;
  extractedData?: ExtractedData;
  missingFields: string[];
  verifiedData?: VerifiedData;
  verificationResult?: VerificationResult;
  reviewedBy?: string;
  reviewedAt?: Date;
  uploadedBy: string;
  auditTrail: AuditEntry[];
  createdAt?: Date;
  updatedAt?: Date;
}

const ExtractedFieldSchema = new Schema<ExtractedField>(
  {
    value: { type: String, required: true },
    confidence: { type: String, enum: ["low", "medium", "high"], required: true },
    originalValue: String,
  },
  { _id: false },
);

const ExtractedDataSchema = new Schema<ExtractedData>(
  {
    clinicName: ExtractedFieldSchema,
    licenseNumber: ExtractedFieldSchema,
    issueDate: ExtractedFieldSchema,
    expiryDate: ExtractedFieldSchema,
    address: ExtractedFieldSchema,
    notes: ExtractedFieldSchema,
    additionalData: { type: Map, of: ExtractedFieldSchema },
  },
  { _id: false },
);

const AuditEntrySchema = new Schema<AuditEntry>(
  {
    action: { type: String, required: true },
    userId: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    details: { type: Schema.Types.Mixed },
  },
  { _id: false },
);

const ClinicDocumentSchema = new Schema<ClinicDocumentMongo>(
  {
    organisationId: { type: String, required: true },
    fileName: { type: String, required: true },
    originalName: { type: String, required: true },
    fileType: { type: String, required: true },
    fileSize: { type: Number, required: true },
    localPath: String,
    s3Key: String,
    status: {
      type: String,
      enum: ["uploaded", "processing", "needs_review", "verified"],
      default: "uploaded",
    },
    extractedData: ExtractedDataSchema,
    missingFields: { type: [String], default: [] },
    verifiedData: { type: Schema.Types.Mixed },
    verificationResult: {
      type: String,
      enum: ["approved", "reupload_required"],
    },
    reviewedBy: String,
    reviewedAt: Date,
    uploadedBy: { type: String, required: true },
    auditTrail: { type: [AuditEntrySchema], default: [] },
  },
  { timestamps: true },
);

ClinicDocumentSchema.index({ organisationId: 1, status: 1, createdAt: -1 });
ClinicDocumentSchema.index({ uploadedBy: 1 });

export type ClinicDocumentDocument = HydratedDocument<ClinicDocumentMongo>;
export default model<ClinicDocumentMongo>("ClinicDocument", ClinicDocumentSchema);
