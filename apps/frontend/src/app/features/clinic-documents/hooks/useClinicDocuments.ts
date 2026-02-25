"use client";
import { useEffect, useCallback, useRef } from "react";
import { useOrgStore } from "@/app/stores/orgStore";
import { ClinicDocumentService } from "../services/clinicDocumentService";
import { useClinicDocumentStore } from "../stores/clinicDocumentStore";
import type { ClinicDocument } from "../types";

const DEMO_ORG_ID =
  process.env.NEXT_PUBLIC_DISABLE_AUTH_GUARD === "true"
    ? (process.env.NEXT_PUBLIC_DEMO_ORG_ID ?? "demo-org")
    : null;

export function useClinicDocuments(statusFilter = "all") {
  const { documents, total, page, pages, status, setDocuments, setStatus, upsertDocument, removeDocument } =
    useClinicDocumentStore();
  const storeOrgId = useOrgStore((s) => s.primaryOrgId);
  const primaryOrgId = storeOrgId ?? DEMO_ORG_ID;
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  const load = useCallback(
    async (opts?: { silent?: boolean; pageNum?: number }) => {
      if (!primaryOrgId) return;
      if (!opts?.silent) setStatus("loading");
      try {
        const res = await ClinicDocumentService.list({
          organisationId: primaryOrgId,
          status: statusFilter !== "all" ? statusFilter : undefined,
          page: opts?.pageNum ?? 1,
        });
        setDocuments(res.docs, res.total, res.page, res.pages);
      } catch {
        setStatus("error");
      }
    },
    [primaryOrgId, statusFilter, setDocuments, setStatus],
  );

  // Poll documents that are in "processing" status
  const startPolling = useCallback(() => {
    if (pollingRef.current) return;
    pollingRef.current = setInterval(async () => {
      if (!primaryOrgId) return;
      const processing = useClinicDocumentStore
        .getState()
        .documents.filter((d) => d.status === "processing");
      if (processing.length === 0) {
        clearInterval(pollingRef.current!);
        pollingRef.current = null;
        return;
      }
      // Re-fetch each processing document
      await Promise.all(
        processing.map(async (d) => {
          try {
            const updated = await ClinicDocumentService.getById(d._id);
            if (updated.status !== "processing") upsertDocument(updated);
          } catch {
            /* ignore */
          }
        }),
      );
    }, 3000);
  }, [primaryOrgId, upsertDocument]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === "processing");
    if (hasProcessing) startPolling();
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, [documents, startPolling]);

  const upload = useCallback(
    async (files: File[]) => {
      if (!primaryOrgId) throw new Error("No organisation selected");
      const docs = await ClinicDocumentService.upload(files, primaryOrgId);
      docs.forEach((d) => upsertDocument(d));
      return docs;
    },
    [primaryOrgId, upsertDocument],
  );

  const triggerExtraction = useCallback(
    async (id: string) => {
      const doc = await ClinicDocumentService.triggerExtraction(id);
      upsertDocument(doc);
      startPolling();
      return doc;
    },
    [upsertDocument, startPolling],
  );

  const deleteDoc = useCallback(
    async (id: string) => {
      await ClinicDocumentService.deleteDoc(id);
      removeDocument(id);
    },
    [removeDocument],
  );

  return {
    documents,
    total,
    page,
    pages,
    isLoading: status === "loading",
    upload,
    triggerExtraction,
    deleteDoc,
    reload: load,
  };
}

export function useClinicDocument(id: string) {
  const { upsertDocument } = useClinicDocumentStore();
  const doc = useClinicDocumentStore((s) => s.documents.find((d) => d._id === id));

  const refresh = useCallback(async () => {
    const updated = await ClinicDocumentService.getById(id);
    upsertDocument(updated);
    return updated;
  }, [id, upsertDocument]);

  const submitReview = useCallback(
    async (payload: Parameters<typeof ClinicDocumentService.submitReview>[1]) => {
      const updated = await ClinicDocumentService.submitReview(id, payload);
      upsertDocument(updated);
      return updated;
    },
    [id, upsertDocument],
  );

  return { doc, refresh, submitReview };
}
