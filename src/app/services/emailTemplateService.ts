import apiClient from "@/app/services/apiClient";
import BASE_URL from "@/app/urlConfig/urlConfig";
import { getSessionToken } from "@/lib/session";

export type EmailTemplateSummary = { key: string; name: string; description: string; editable: boolean };
export type EmailTemplatePreview = EmailTemplateSummary & { html: string; subject_template?: string; intro?: string };

const endpoint = `${BASE_URL}/api/admin/email-templates`;
const headers = () => ({ Accept: "application/json", Authorization: `Bearer ${getSessionToken() ?? ""}` });

export async function listEmailTemplates(signal?: AbortSignal) {
    const { data } = await apiClient.get<{ data: EmailTemplateSummary[] }>(endpoint, { headers: headers(), signal });
    return data.data;
}

export async function previewEmailTemplate(key: string, signal?: AbortSignal) {
    const { data } = await apiClient.get<{ data: EmailTemplatePreview }>(`${endpoint}/${encodeURIComponent(key)}`, { headers: headers(), signal });
    return data.data;
}

export async function updateInvoiceEmailTemplate(subject_template: string, intro: string) {
    const { data } = await apiClient.put<{ data: EmailTemplatePreview }>(`${endpoint}/invoice`, { subject_template, intro }, { headers: headers() });
    return data.data;
}
