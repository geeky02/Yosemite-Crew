# Clinic Document Management Module

## Overview

A full-stack PMS module for uploading clinic documents, extracting key fields via a mock OCR/NLP service, and routing documents through a reviewer verification workflow.

---

## Architecture

```
apps/
  backend/src/
    models/clinicDocument.ts          – MongoDB schema & types
    services/clinicDocument.service.ts – Business logic + mock extraction
    controllers/web/clinicDocument.controller.ts
    routers/clinicDocument.router.ts  – REST API routes
    uploads/clinic-documents/         – Local file storage (dev only)

  frontend/src/app/features/clinic-documents/
    types/index.ts                    – Shared TypeScript types + constants
    services/clinicDocumentService.ts – Axios API client
    stores/clinicDocumentStore.ts     – Zustand global state
    hooks/useClinicDocuments.ts       – React hooks (load, upload, poll)
    components/
      UploadZone.tsx                  – Drag-and-drop multi-file upload
      DocumentCard.tsx                – Per-document card with actions
      DocumentList.tsx                – Filterable grid of cards
      ExtractionPanel.tsx             – Read-only extracted fields display
      ReviewerScreen.tsx              – Editable review form + decision
      AuditTimeline.tsx               – Document lifecycle timeline
      StatusBadge.tsx                 – Status pill badge
      ConfidenceBadge.tsx             – Confidence level badge
    pages/
      DocumentCenter.tsx              – Main upload + list page
      ReviewPage.tsx                  – Split-panel review screen

  frontend/src/app/(routes)/(app)/
    documents/page.tsx                – /documents route
    documents/[id]/review/page.tsx    – /documents/:id/review route
```

---

## API Contract

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/v1/clinic-documents/upload` | Upload 1–10 files (multipart, field: `files`) |
| GET | `/v1/clinic-documents` | List documents (query: `organisationId`, `status`, `page`, `limit`) |
| GET | `/v1/clinic-documents/:id` | Get single document with all fields |
| POST | `/v1/clinic-documents/:id/extract` | Trigger mock extraction (202 Accepted, async) |
| GET | `/v1/clinic-documents/:id/file` | Stream raw file (inline) |
| PUT | `/v1/clinic-documents/:id/review` | Submit reviewer corrections + decision |
| GET | `/v1/clinic-documents/:id/audit` | Get audit trail only |
| DELETE | `/v1/clinic-documents/:id` | Delete document and file from disk |

### Upload request (multipart)
```
POST /v1/clinic-documents/upload
Content-Type: multipart/form-data
x-org-id: <organisationId>

files: [File, File, ...]
```

### Review request body
```json
{
  "verifiedData": {
    "clinicName": "Springfield Vet Clinic",
    "licenseNumber": "VET-123456",
    "issueDate": "2024-01-15",
    "expiryDate": "2026-01-14",
    "address": "123 Main St, Springfield, CA 90210",
    "notes": "Annual renewal required"
  },
  "verificationResult": "approved"
}
```

---

## Document Lifecycle

```
uploaded → [Extract Data clicked] → processing → needs_review → [Reviewer submits] → verified
```

Each status transition is recorded in `auditTrail` with userId, timestamp, and contextual details.

---

## Extracted Fields

| Field | Mandatory | Notes |
|-------|-----------|-------|
| `clinicName` | ✓ | Required for approval |
| `licenseNumber` | ✓ | Required for approval |
| `expiryDate` | ✓ | Required for approval |
| `address` | ✓ | Required for approval |
| `issueDate` | – | Optional |
| `notes` | – | Optional |
| `additionalData` | – | Dynamic key-value pairs |

Each field carries a `confidence` level: `low` · `medium` · `high`.

---

## Assumptions

1. **Local file storage** is used for development (`uploads/clinic-documents/`). In production, replace `localPath` with S3 key and use the existing `uploadBufferAsFile()` / `generatePresignedUrl()` helpers in `middlewares/upload.ts`.

2. **Mock extraction** simulates a 2–4 second OCR delay using `setTimeout`. It generates realistic values with randomised confidence levels and intentionally drops 0–2 fields (~20% chance a mandatory field is missing) to exercise the validation UI.

3. **Authentication** uses the existing `x-org-id` header and Cognito `AuthenticatedRequest` pattern. All endpoints accept unauthenticated requests in local dev (auth guard disabled via `NEXT_PUBLIC_DISABLE_AUTH_GUARD=true`).

4. **Polling**: The frontend polls processing documents every 3 seconds and stops automatically once all reach `needs_review`.

5. **Re-extraction**: Only documents in `uploaded` or `needs_review` status can be re-extracted.

---

## Extending to a Real OCR Provider

### Reducto.ai (recommended)

```typescript
// Replace mockExtract() in clinicDocument.service.ts with:
import axios from "axios";

async function reductoExtract(filePath: string): Promise<ExtractedData> {
  const form = new FormData();
  form.append("file", fs.createReadStream(filePath));

  const { data } = await axios.post(
    "https://platform.reducto.ai/parse",
    form,
    { headers: { Authorization: `Bearer ${process.env.REDUCTO_API_KEY}` } },
  );

  return normaliseReductoResponse(data);
}
```

### Other providers

| Provider | Endpoint style | Free tier |
|----------|---------------|-----------|
| Reducto.ai | REST + structured output | Yes |
| AWS Textract | SDK (`DetectDocumentText`) | Pay-per-use |
| Google Document AI | REST | $300 credit |
| Azure Form Recognizer | REST | 500 pages/month free |

---

## Webhook-style Status Updates (Extension Path)

To add real-time status pushes instead of polling:

1. Install `socket.io` (already in the backend).
2. Emit a `document:status` event from `clinicDocument.service.ts` after extraction completes.
3. Subscribe in `useClinicDocuments.ts` via the existing Socket.io client.

```typescript
// backend – after doc.save()
io.to(`org:${doc.organisationId}`).emit("document:status", {
  id: doc._id,
  status: doc.status,
});

// frontend – in the hook
socket.on("document:status", ({ id, status }) => upsertDocument({ ...doc, status }));
```
