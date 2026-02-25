import { create } from "zustand";
import type { ClinicDocument, DocumentStatus } from "../types";

interface ClinicDocumentState {
  documents: ClinicDocument[];
  total: number;
  page: number;
  pages: number;
  status: "idle" | "loading" | "loaded" | "error";
  activeDocumentId: string | null;

  setDocuments: (docs: ClinicDocument[], total: number, page: number, pages: number) => void;
  upsertDocument: (doc: ClinicDocument) => void;
  removeDocument: (id: string) => void;
  setStatus: (status: ClinicDocumentState["status"]) => void;
  setActivedDocumentId: (id: string | null) => void;
  getActiveDocument: () => ClinicDocument | null;
}

export const useClinicDocumentStore = create<ClinicDocumentState>((set, get) => ({
  documents: [],
  total: 0,
  page: 1,
  pages: 1,
  status: "idle",
  activeDocumentId: null,

  setDocuments: (docs, total, page, pages) =>
    set({ documents: docs, total, page, pages, status: "loaded" }),

  upsertDocument: (doc) =>
    set((state) => {
      const idx = state.documents.findIndex((d) => d._id === doc._id);
      if (idx >= 0) {
        const updated = [...state.documents];
        updated[idx] = doc;
        return { documents: updated };
      }
      return { documents: [doc, ...state.documents], total: state.total + 1 };
    }),

  removeDocument: (id) =>
    set((state) => ({
      documents: state.documents.filter((d) => d._id !== id),
      total: Math.max(0, state.total - 1),
    })),

  setStatus: (status) => set({ status }),

  setActivedDocumentId: (id) => set({ activeDocumentId: id }),

  getActiveDocument: () => {
    const { documents, activeDocumentId } = get();
    return documents.find((d) => d._id === activeDocumentId) ?? null;
  },
}));
