import { getData, postData, putData, deleteData } from "@/app/services/axios";
import api from "@/app/services/axios";
import type {
  ClinicDocument,
  ClinicDocumentListResponse,
  ReviewPayload,
} from "../types";

const BASE = "/v1/clinic-documents";

export const ClinicDocumentService = {
  async upload(files: File[], organisationId: string): Promise<ClinicDocument[]> {
    const form = new FormData();
    files.forEach((f) => form.append("files", f));
    form.append("organisationId", organisationId);

    const res = await api.post<{ data: ClinicDocument[] }>(`${BASE}/upload`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data.data;
  },

  async list(params: {
    organisationId?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<ClinicDocumentListResponse> {
    const res = await getData<{ data: ClinicDocumentListResponse }>(BASE, params as Record<string, unknown>);
    return res.data.data;
  },

  async getById(id: string): Promise<ClinicDocument> {
    const res = await getData<{ data: ClinicDocument }>(`${BASE}/${id}`);
    return res.data.data;
  },

  async triggerExtraction(id: string): Promise<ClinicDocument> {
    const res = await postData<{ data: ClinicDocument }>(`${BASE}/${id}/extract`);
    return res.data.data;
  },

  async submitReview(id: string, payload: ReviewPayload): Promise<ClinicDocument> {
    const res = await putData<{ data: ClinicDocument }>(`${BASE}/${id}/review`, payload);
    return res.data.data;
  },

  async deleteDoc(id: string): Promise<void> {
    await deleteData(`${BASE}/${id}`);
  },

  getFileUrl(id: string): string {
    return `${process.env.NEXT_PUBLIC_BASE_URL}v1/clinic-documents/${id}/file`;
  },
};
