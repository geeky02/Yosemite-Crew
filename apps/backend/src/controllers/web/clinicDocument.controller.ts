import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { ClinicDocumentService } from "../../services/clinicDocument.service.js";
import logger from "../../utils/logger.js";
import type { AuthenticatedRequest } from "../../middlewares/auth.js";

function parseError(err: unknown, fallback: string): { status: number; message: string } {
  const message = err instanceof Error ? err.message : fallback;
  const status =
    message.includes("not found") ? 404
    : message.includes("not allowed") || message.includes("exceeds") ? 400
    : message.includes("Cannot") || message.includes("not ready") ? 422
    : 500;
  return { status, message };
}

export const ClinicDocumentController = {
  // POST /v1/clinic-documents/upload
  async upload(req: Request, res: Response) {
    try {
      const authReq = req as AuthenticatedRequest;
      const uploadedBy = authReq.userId ?? "anonymous";
      const organisationId =
        (req.headers["x-org-id"] as string) || req.body.organisationId;

      if (!organisationId) {
        return res.status(400).json({ message: "organisationId is required (via x-org-id header or body)" });
      }

      if (!req.files || Object.keys(req.files).length === 0) {
        return res.status(400).json({ message: "No files uploaded" });
      }

      // express-fileupload places files under req.files
      const rawFiles = req.files["files"];
      const fileArray = Array.isArray(rawFiles) ? rawFiles : [rawFiles];

      const normalized = fileArray.map((f) => ({
        name: f.name,
        data: f.data,
        mimetype: f.mimetype,
        size: f.size,
      }));

      const docs = await ClinicDocumentService.uploadDocuments(
        normalized,
        organisationId,
        uploadedBy,
      );

      return res.status(201).json({
        message: `${docs.length} document(s) uploaded successfully`,
        data: docs,
      });
    } catch (err) {
      logger.error("[ClinicDoc] Upload error:", err);
      const { status, message } = parseError(err, "Upload failed");
      return res.status(status).json({ message });
    }
  },

  // GET /v1/clinic-documents
  async list(req: Request, res: Response) {
    try {
      const organisationId =
        (req.headers["x-org-id"] as string) || (req.query.organisationId as string);

      if (!organisationId) {
        return res.status(400).json({ message: "organisationId is required" });
      }

      const { status, page, limit } = req.query as Record<string, string>;
      const result = await ClinicDocumentService.list(organisationId, {
        status,
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 20,
      });

      return res.status(200).json({ message: "Documents fetched", data: result });
    } catch (err) {
      logger.error("[ClinicDoc] List error:", err);
      const { status, message } = parseError(err, "Failed to fetch documents");
      return res.status(status).json({ message });
    }
  },

  // GET /v1/clinic-documents/:id
  async getById(req: Request, res: Response) {
    try {
      const doc = await ClinicDocumentService.getById(req.params.id);
      return res.status(200).json({ message: "Document fetched", data: doc });
    } catch (err) {
      const { status, message } = parseError(err, "Failed to fetch document");
      return res.status(status).json({ message });
    }
  },

  // POST /v1/clinic-documents/:id/extract
  async triggerExtraction(req: Request, res: Response) {
    try {
      const authReq = req as AuthenticatedRequest;
      const requestingUserId = authReq.userId ?? "anonymous";
      const doc = await ClinicDocumentService.triggerExtraction(
        req.params.id,
        requestingUserId,
      );
      return res.status(202).json({
        message: "Extraction started. Poll status to check progress.",
        data: doc,
      });
    } catch (err) {
      const { status, message } = parseError(err, "Extraction trigger failed");
      return res.status(status).json({ message });
    }
  },

  // PUT /v1/clinic-documents/:id/review
  async submitReview(req: Request, res: Response) {
    try {
      const authReq = req as AuthenticatedRequest;
      const reviewerId = authReq.userId ?? "anonymous";
      const { verifiedData, verificationResult } = req.body;

      if (!verifiedData || !verificationResult) {
        return res.status(400).json({ message: "verifiedData and verificationResult are required" });
      }
      if (!["approved", "reupload_required"].includes(verificationResult)) {
        return res.status(400).json({ message: "verificationResult must be 'approved' or 'reupload_required'" });
      }

      const doc = await ClinicDocumentService.submitReview(req.params.id, reviewerId, {
        verifiedData,
        verificationResult,
      });

      return res.status(200).json({ message: "Review submitted", data: doc });
    } catch (err) {
      const { status, message } = parseError(err, "Review submission failed");
      return res.status(status).json({ message });
    }
  },

  // GET /v1/clinic-documents/:id/file
  async serveFile(req: Request, res: Response) {
    try {
      const doc = await ClinicDocumentService.getById(req.params.id);

      if (!doc.localPath) {
        return res.status(404).json({ message: "File not available" });
      }

      const filePath = ClinicDocumentService.getFilePath(doc.localPath);
      if (!filePath) {
        return res.status(404).json({ message: "File not found on disk" });
      }

      res.setHeader("Content-Type", doc.fileType);
      res.setHeader(
        "Content-Disposition",
        `inline; filename="${encodeURIComponent(doc.originalName)}"`,
      );
      res.setHeader("Content-Length", fs.statSync(filePath).size);
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      const { status, message } = parseError(err, "Failed to serve file");
      return res.status(status).json({ message });
    }
  },

  // DELETE /v1/clinic-documents/:id
  async deleteDoc(req: Request, res: Response) {
    try {
      const authReq = req as AuthenticatedRequest;
      const userId = authReq.userId ?? "anonymous";
      await ClinicDocumentService.delete(req.params.id, userId);
      return res.status(200).json({ message: "Document deleted" });
    } catch (err) {
      const { status, message } = parseError(err, "Delete failed");
      return res.status(status).json({ message });
    }
  },

  // GET /v1/clinic-documents/:id/audit
  async getAudit(req: Request, res: Response) {
    try {
      const doc = await ClinicDocumentService.getById(req.params.id);
      return res.status(200).json({ message: "Audit trail fetched", data: doc.auditTrail });
    } catch (err) {
      const { status, message } = parseError(err, "Failed to fetch audit trail");
      return res.status(status).json({ message });
    }
  },
};
