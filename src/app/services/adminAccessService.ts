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
      return "This record has changed and can no longer be updated.";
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
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  is_active: boolean;
  deleted_at: string | null;
  email: string;
  user_type: string | null;
  access_role: "a" | "sa" | null;
  created_at: string | null;
};

export type AccountGroup = "all" | "individual" | "corporate" | "admin" | "superadmin";

export type UserFilters = {
  account_group?: AccountGroup;
  search?: string;
  created_from?: string;
  created_to?: string;
};

export async function listOverallUsers(
  page: number,
  signal: AbortSignal,
  status: "current" | "deleted" = "current",
  filters: UserFilters = {},
) {
  const { data } = await apiClient.get<{ data: OverallUser[]; last_page: number }>(`${endpoint}/users`, {
    params: { page, status, ...filters }, headers: authHeaders(), signal,
  });
  return data;
}

export type UserDetails = {
  first_name: string;
  middle_name: string | null;
  last_name: string;
  email: string;
};

export async function updateOverallUser(id: number, details: UserDetails) {
  const { data } = await apiClient.patch<{ data: OverallUser }>(`${endpoint}/users/${id}`, details, {
    headers: authHeaders(),
  });
  return data.data;
}

export async function setOverallUserStatus(id: number, isActive: boolean) {
  const { data } = await apiClient.patch<{ data: OverallUser }>(`${endpoint}/users/${id}/status`, { is_active: isActive }, {
    headers: authHeaders(),
  });
  return data.data;
}

export async function deleteOverallUser(id: number) {
  const { data } = await apiClient.delete<{ data: OverallUser }>(`${endpoint}/users/${id}`, { headers: authHeaders() });
  return data.data;
}

export async function revokeOverallUserAdminRole(id: number) {
  const { data } = await apiClient.delete<{ data: OverallUser }>(
    `${endpoint}/users/${id}/admin-role`, { headers: authHeaders() },
  );
  return data.data;
}
