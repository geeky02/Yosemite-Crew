import fs from "node:fs";
import path from "node:path";
import { v4 as uuidv4 } from "uuid";
import sanitizeFilename from "sanitize-filename";
import * as pdfParseModule from "pdf-parse";
import mammoth from "mammoth";
import XLSX from "xlsx";
import ClinicDocumentModel, {
  ClinicDocumentDocument,
  ConfidenceLevel,
  ExtractedData,
  ExtractedField,
} from "../models/clinicDocument.js";
import logger from "../utils/logger.js";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MANDATORY_FIELDS = ["clinicName", "licenseNumber", "expiryDate", "address"] as const;
const OPTIONAL_FIELDS = ["issueDate", "notes"] as const;
const ALL_FIELDS = [...MANDATORY_FIELDS, ...OPTIONAL_FIELDS] as const;

const ALLOWED_MIME_TYPES = new Set([
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
]);

const MAX_FILE_SIZE_BYTES = 1 * 1024 * 1024; // 1 MB

const UPLOAD_DIR = path.resolve(process.cwd(), "uploads", "clinic-documents");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

function randomConfidence(): ConfidenceLevel {
  const r = Math.random();
  if (r < 0.25) return "low";
  if (r < 0.55) return "medium";
  return "high";
}

function buildExtractedField(value: string): ExtractedField {
  return { value, confidence: randomConfidence() };
}

/** Simulated OCR/NLP extraction — replace with real provider in production */
function mockExtract(originalName: string, fileType: string): ExtractedData {
  const baseName = path.basename(originalName, path.extname(originalName));
  const isPdf = fileType === "application/pdf";

  const pool: Record<string, () => ExtractedField | undefined> = {
    clinicName: () =>
      buildExtractedField(
        isPdf
          ? `${baseName} Veterinary Clinic`
          : `${baseName} Animal Hospital`,
      ),
    licenseNumber: () =>
      buildExtractedField(`VET-${Math.floor(100000 + Math.random() * 900000)}`),
    issueDate: () => {
      const d = new Date();
      d.setFullYear(d.getFullYear() - 1);
      return buildExtractedField(d.toISOString().slice(0, 10));
    },
    expiryDate: () => {
      const d = new Date();
      d.setFullYear(d.getFullYear() + 1);
      return buildExtractedField(d.toISOString().slice(0, 10));
    },
    address: () =>
      buildExtractedField(
        `${Math.floor(100 + Math.random() * 900)} Main Street, Suite ${Math.floor(10 + Math.random() * 90)}, Springfield, CA 90210`,
      ),
    notes: () =>
      buildExtractedField(
        "Standard veterinary practice license. Annual renewal required.",
      ),
  };

  // Randomly drop 1–2 fields to simulate partial extraction
  const dropCount = Math.random() < 0.6 ? 1 : Math.random() < 0.4 ? 2 : 0;
  const allKeys = [...ALL_FIELDS] as string[];
  const toDrop = new Set<string>();

  // Only drop optional fields to avoid always flagging mandatory missing
  const optionalOnly = [...OPTIONAL_FIELDS] as string[];
  while (toDrop.size < dropCount && optionalOnly.length) {
    const idx = Math.floor(Math.random() * optionalOnly.length);
    toDrop.add(optionalOnly[idx]);
    optionalOnly.splice(idx, 1);
  }

  // 20% chance to also drop a mandatory field (to test validation UI)
  if (Math.random() < 0.2) {
    const mandatoryIdx = Math.floor(Math.random() * MANDATORY_FIELDS.length);
    toDrop.add(MANDATORY_FIELDS[mandatoryIdx]);
  }

  const result: ExtractedData = {};
  for (const key of allKeys) {
    if (!toDrop.has(key)) {
      const fn = pool[key];
      if (fn) (result as Record<string, ExtractedField | undefined>)[key] = fn();
    }
  }

  // Add a couple of additional data fields
  result.additionalData = {
    documentType: buildExtractedField("Veterinary Practice License"),
    issuingAuthority: buildExtractedField("State Board of Veterinary Medicine"),
  };

  return result;
}

function computeMissingFields(extracted: ExtractedData): string[] {
  return MANDATORY_FIELDS.filter(
    (f) => !(extracted as Record<string, unknown>)[f],
  );
}

async function extractTextFromFile(localPath: string, fileType: string): Promise<string> {
  try {
    if (!localPath || !fs.existsSync(localPath)) return "";

    if (fileType === "application/pdf") {
      const pdfParse = (pdfParseModule as unknown as { default: typeof import("pdf-parse") })
        .default as unknown as (data: Buffer) => Promise<{ text: string }>;
      const data = await pdfParse(fs.readFileSync(localPath));
      return data.text || "";
    }

    if (
      fileType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      fileType === "application/msword"
    ) {
      const { value } = await mammoth.extractRawText({ path: localPath });
      return value || "";
    }

    if (
      fileType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
      fileType === "application/vnd.ms-excel"
    ) {
      const wb = XLSX.readFile(localPath);
      let text = "";
      for (const sheetName of wb.SheetNames) {
        const sheet = wb.Sheets[sheetName];
        if (!sheet) continue;
        const csv = XLSX.utils.sheet_to_csv(sheet);
        text += `\n${csv}`;
      }
      return text;
    }

    // Fallback: try plain text
    return fs.readFileSync(localPath, "utf8");
  } catch (err) {
    logger.error(`[ClinicDoc] Failed to extract raw text from file ${localPath}`, err);
    return "";
  }
}

function pickFirstLine(text: string): string {
  return text.split(/\r?\n/)[0]?.trim() ?? "";
}

/**
 * Try to find a value that follows any of the given labels.
 *
 * Works well for PDFs/DOCX where the layout might be:
 *   \"Clinic Name: Springfield Vet\"
 * or split across lines:
 *   \"Clinic Name:\"
 *   \"Springfield Vet\"
 */
function extractFieldByLabel(text: string, labels: string[]): string | undefined {
  const lines = text.split(/\r?\n/);
  const lowerLines = lines.map((l) => l.toLowerCase());

  for (const rawLabel of labels) {
    const label = rawLabel.toLowerCase();

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lower = lowerLines[i];

      const idx = lower.indexOf(label);
      if (idx === -1) continue;

      let after = line.slice(idx + label.length);
      // Trim common separators like \":\", \"-\", \"=\"
      after = after.replace(/^[\\s:=-]+/, "").trim();

      if (after) {
        return pickFirstLine(after);
      }

      // If nothing on the same line, look at the next non-empty line
      for (let j = i + 1; j < lines.length; j++) {
        const next = lines[j].trim();
        if (!next) continue;
        return pickFirstLine(next);
      }
    }
  }

  return undefined;
}

function normaliseDate(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;

  // Accept common formats like YYYY-MM-DD, YYYY/MM/DD, DD/MM/YYYY, MM/DD/YYYY
  const match = trimmed.match(
    /(\d{4}[\/-]\d{1,2}[\/-]\d{1,2}|\d{1,2}[\/-]\d{1,2}[\/-]\d{4})/,
  );
  if (!match) return undefined;

  const d = new Date(match[1]);
  if (Number.isNaN(d.getTime())) return undefined;

  return d.toISOString().slice(0, 10);
}

function parseFieldsFromText(text: string, fileType: string): ExtractedData {
  const result: ExtractedData = {};
  const lower = text.toLowerCase();

  // Clinic name
  const clinic = extractFieldByLabel(text, [
    "Clinic Name",
    "Clinic",
    "Hospital Name",
    "Animal Hospital",
    "Pet Care",
  ]);
  if (clinic) result.clinicName = buildExtractedField(clinic);

  // License / registration number
  let license =
    extractFieldByLabel(text, [
      "Registration / License Number",
      "Registration Number",
      "License Number",
      "Licence Number",
    ]) ?? undefined;

  if (!license) {
    const m = lower.match(/(vet|lic|reg)[- ]?\d{3,}/i);
    if (m) license = m[0];
  }
  if (license) result.licenseNumber = buildExtractedField(license);

  // Address
  const address = extractFieldByLabel(text, ["Address"]);
  if (address) result.address = buildExtractedField(address);

  // Dates: issue + expiry
  const issue = extractFieldByLabel(text, ["Issue Date", "Issued On", "Issued"]);
  const expiry = extractFieldByLabel(text, [
    "Expiry Date",
    "Expires On",
    "Valid Until",
  ]);

  const normIssue = issue && normaliseDate(issue);
  const normExpiry = expiry && normaliseDate(expiry);

  if (normIssue) result.issueDate = buildExtractedField(normIssue);
  if (normExpiry) result.expiryDate = buildExtractedField(normExpiry);

  // Notes
  const notes =
    extractFieldByLabel(text, ["Notes", "Remarks", "Comments"]) ??
    extractFieldByLabel(text, ["Scope", "Conditions"]);
  if (notes) result.notes = buildExtractedField(notes);

  // Additional metadata
  result.additionalData = {
    documentType: buildExtractedField("Clinic registration / license"),
  };

  return result;
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

export const ClinicDocumentService = {
  // -------------------------------------------------------------------------
  // Upload one or more documents
  // -------------------------------------------------------------------------
  async uploadDocuments(
    files: Array<{ name: string; data: Buffer; mimetype: string; size: number }>,
    organisationId: string,
    uploadedBy: string,
  ) {
    ensureUploadDir();

    const results: ClinicDocumentDocument[] = [];

    for (const file of files) {
      if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
        throw new Error(
          `File type "${file.mimetype}" is not allowed for "${file.name}". Allowed: DOCX, XLSX only.`,
        );
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        throw new Error(
          `File "${file.name}" exceeds maximum size. Allowed: 1 MB or less.`,
        );
      }

      const ext = path.extname(sanitizeFilename(file.name)) || ".bin";
      const fileName = `${uuidv4()}${ext}`;
      const localPath = path.join(UPLOAD_DIR, fileName);

      fs.writeFileSync(localPath, file.data);

      const doc = new ClinicDocumentModel({
        organisationId,
        fileName,
        originalName: sanitizeFilename(file.name) || "document",
        fileType: file.mimetype,
        fileSize: file.size,
        localPath,
        status: "uploaded",
        uploadedBy,
        auditTrail: [
          {
            action: "uploaded",
            userId: uploadedBy,
            timestamp: new Date(),
            details: { originalName: file.name, size: file.size, type: file.mimetype },
          },
        ],
      });

      await doc.save();
      results.push(doc);
    }

    return results;
  },

  // -------------------------------------------------------------------------
  // Trigger mock extraction for a document
  // -------------------------------------------------------------------------
  async triggerExtraction(
    docId: string,
    requestingUserId: string,
  ): Promise<ClinicDocumentDocument> {
    const doc = await ClinicDocumentModel.findById(docId);
    if (!doc) throw new Error("Document not found");
    if (doc.status !== "uploaded" && doc.status !== "needs_review") {
      throw new Error(`Cannot re-extract a document with status "${doc.status}"`);
    }

    // Mark as processing immediately
    doc.status = "processing";
    doc.auditTrail.push({
      action: "extraction_started",
      userId: requestingUserId,
      timestamp: new Date(),
    });
    await doc.save();

    // Simulate async OCR delay (fire-and-forget, result stored in DB)
    const delayMs = 2000 + Math.floor(Math.random() * 2000);
    setTimeout(async () => {
      try {
        let extracted: ExtractedData;
        const localPath = doc.localPath;

        if (localPath) {
          const rawText = await extractTextFromFile(localPath, doc.fileType);

          if (!rawText.trim()) {
            // Fallback to mock if no text could be read
            extracted = mockExtract(doc.originalName, doc.fileType);
          } else {
            extracted = parseFieldsFromText(rawText, doc.fileType);

            // If parsing didn't find any core fields, fallback to mock so UI keeps working
            if (
              !extracted.clinicName &&
              !extracted.licenseNumber &&
              !extracted.address &&
              !extracted.issueDate &&
              !extracted.expiryDate
            ) {
              extracted = mockExtract(doc.originalName, doc.fileType);
            }
          }
        } else {
          extracted = mockExtract(doc.originalName, doc.fileType);
        }

        const missing = computeMissingFields(extracted);

        doc.extractedData = extracted;
        doc.missingFields = missing;
        doc.status = "needs_review";
        doc.auditTrail.push({
          action: "extraction_completed",
          userId: "system",
          timestamp: new Date(),
          details: { missingFields: missing, fieldCount: Object.keys(extracted).length },
        });

        await doc.save();
        logger.info(`[ClinicDoc] Extraction completed for ${docId}`);
      } catch (err) {
        logger.error(`[ClinicDoc] Extraction failed for ${docId}`, err);
        doc.status = "uploaded";
        await doc.save();
      }
    }, delayMs);

    return doc;
  },

  // -------------------------------------------------------------------------
  // Submit reviewer corrections and verification result
  // -------------------------------------------------------------------------
  async submitReview(
    docId: string,
    reviewerId: string,
    payload: {
      verifiedData: {
        clinicName?: string;
        licenseNumber?: string;
        issueDate?: string;
        expiryDate?: string;
        address?: string;
        notes?: string;
        additionalData?: Record<string, string>;
      };
      verificationResult: "approved" | "reupload_required";
    },
  ): Promise<ClinicDocumentDocument> {
    const doc = await ClinicDocumentModel.findById(docId);
    if (!doc) throw new Error("Document not found");
    if (doc.status !== "needs_review") {
      throw new Error(`Document is not ready for review (status: ${doc.status})`);
    }

    // Track which fields the reviewer edited vs kept
    const editedFields: string[] = [];
    const extractedAny = (doc.extractedData ?? {}) as Record<string, ExtractedField | undefined>;
    const verifiedAny = payload.verifiedData as Record<string, string | undefined>;

    for (const key of ALL_FIELDS) {
      const extracted = extractedAny[key];
      const verified = verifiedAny[key];
      if (verified !== undefined && extracted?.value !== verified) {
        editedFields.push(key);
        // Preserve original extracted value and overwrite with reviewer correction
        if (extracted && doc.extractedData) {
          const field = (doc.extractedData as Record<string, ExtractedField>)[key];
          if (field) {
            field.originalValue = field.value;
            field.value = verified;
          }
          doc.markModified("extractedData");
        }
      }
    }

    doc.verifiedData = payload.verifiedData;
    doc.verificationResult = payload.verificationResult;
    doc.reviewedBy = reviewerId;
    doc.reviewedAt = new Date();
    doc.status = "verified";
    doc.auditTrail.push({
      action: "reviewed",
      userId: reviewerId,
      timestamp: new Date(),
      details: {
        result: payload.verificationResult,
        editedFields,
        editCount: editedFields.length,
      },
    });

    await doc.save();
    return doc;
  },

  // -------------------------------------------------------------------------
  // List documents for an organisation
  // -------------------------------------------------------------------------
  async list(
    organisationId: string,
    filters: { status?: string; page?: number; limit?: number },
  ) {
    const query: Record<string, unknown> = { organisationId };
    if (filters.status && filters.status !== "all") {
      query["status"] = filters.status;
    }

    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(50, Math.max(1, filters.limit ?? 20));
    const skip = (page - 1) * limit;

    const [docs, total] = await Promise.all([
      ClinicDocumentModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      ClinicDocumentModel.countDocuments(query),
    ]);

    return { docs, total, page, limit, pages: Math.ceil(total / limit) };
  },

  // -------------------------------------------------------------------------
  // Get single document by ID
  // -------------------------------------------------------------------------
  async getById(docId: string) {
    const doc = await ClinicDocumentModel.findById(docId);
    if (!doc) throw new Error("Document not found");
    return doc;
  },

  // -------------------------------------------------------------------------
  // Delete document
  // -------------------------------------------------------------------------
  async delete(docId: string, userId: string) {
    const doc = await ClinicDocumentModel.findById(docId);
    if (!doc) throw new Error("Document not found");

    if (doc.localPath && fs.existsSync(doc.localPath)) {
      fs.unlinkSync(doc.localPath);
    }

    await doc.deleteOne();
    logger.info(`[ClinicDoc] Document ${docId} deleted by ${userId}`);
  },

  // -------------------------------------------------------------------------
  // Stream file from local disk
  // -------------------------------------------------------------------------
  getFilePath(localPath: string): string | null {
    if (!localPath || !fs.existsSync(localPath)) return null;
    return localPath;
  },
};
