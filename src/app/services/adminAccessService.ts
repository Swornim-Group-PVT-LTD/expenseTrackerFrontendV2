import axios from "axios";
import apiClient from "@/app/services/apiClient";
import BASE_URL from "@/app/urlConfig/urlConfig";
import { getSessionToken } from "@/lib/session";

export type AdminRequest = {
  user_id: number;
  email: string;
  full_name: string;
  requested_at: string;
  expires_at: string;
  verified_at: string | null;
  approved_at: string | null;
  attempts: number;
  status: "awaiting_verification" | "pending_approval" | "approved" | "locked" | "expired";
};

const endpoint = `${BASE_URL}/api/admin-access`;

function authHeaders() {
  return { Accept: "application/json", Authorization: `Bearer ${getSessionToken() ?? ""}` };
}

export function adminAccessError(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) return fallback;

  switch (error.response?.status) {
    case 403:
      return "Superadmin access is required.";
    case 409:
      return "This request is no longer eligible for approval.";
    case 422:
      return error.response.data?.message ?? fallback;
    case 429:
      return "Too many requests. Wait a minute and try again.";
    default:
      return fallback;
  }
}

export function requestAdminCode(email: string) {
  return apiClient.post(`${endpoint}/request`, { email }, { headers: { Accept: "application/json" } });
}

export function verifyAdminCode(email: string, otp: string) {
  return apiClient.post(`${endpoint}/verify`, { email, otp }, { headers: { Accept: "application/json" } });
}

export async function listAdminRequests(page: number, signal: AbortSignal) {
  const { data } = await apiClient.get<{ data: AdminRequest[]; last_page: number }>(`${endpoint}/requests`, {
    params: { page }, headers: authHeaders(), signal,
  });
  return data;
}

export function approveAdminRequest(userId: number) {
  return apiClient.post(`${endpoint}/requests/${userId}/approve`, {}, { headers: authHeaders() });
}

export function signOutSuperadmin() {
  return apiClient.post(`${BASE_URL}/api/logout`, {}, { headers: authHeaders() });
}

export type OverallUser = {
  id: number;
  full_name: string;
  email: string;
  user_type: string | null;
  access_role: "a" | "sa" | null;
  created_at: string | null;
};

export async function listOverallUsers(page: number, signal: AbortSignal) {
  const { data } = await apiClient.get<{ data: OverallUser[]; last_page: number }>(`${endpoint}/users`, {
    params: { page }, headers: authHeaders(), signal,
  });
  return data;
}
