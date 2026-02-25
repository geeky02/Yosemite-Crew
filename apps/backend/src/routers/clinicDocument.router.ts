import { Router } from "express";
import { ClinicDocumentController } from "../controllers/web/clinicDocument.controller.js";

const router = Router();

// Upload one or more clinic documents (multipart/form-data, field name: "files")
router.post("/upload", ClinicDocumentController.upload);

// List documents (query: organisationId, status, page, limit)
router.get("/", ClinicDocumentController.list);

// Get single document
router.get("/:id", ClinicDocumentController.getById);

// Trigger mock extraction
router.post("/:id/extract", ClinicDocumentController.triggerExtraction);

// Get audit trail
router.get("/:id/audit", ClinicDocumentController.getAudit);

// Serve file (stream from disk)
router.get("/:id/file", ClinicDocumentController.serveFile);

// Submit reviewer corrections + verification result
router.put("/:id/review", ClinicDocumentController.submitReview);

// Delete document
router.delete("/:id", ClinicDocumentController.deleteDoc);

export default router;
