import type { BalanceMutationResponse } from "../types/balanceType";
// services/expenseService.ts
import axios from "@/app/services/apiClient";
import BASE_URL from "@/app/urlConfig/urlConfig";
import {
  AddExpensePayload,
  ExpenseResponse,
  TotalExpenseResponse,
} from "../types/expenseType";

// Helper to get token from cookies
const getToken = (): string => {
  const match = document.cookie.match(new RegExp("(^| )access_token=([^;]+)"));

  if (!match) {
    throw new Error("No access_token found in cookies. Please login first.");
  }

  return match[2];
};

export const getExpenseAttachment = async (
  url: string,
  signal: AbortSignal,
): Promise<Blob | null> => {
  const apiOrigin = new URL(BASE_URL).origin;
  const attachmentUrl = new URL(url, apiOrigin);

  // Legacy public files can still be displayed directly.
  if (
    attachmentUrl.origin !== apiOrigin ||
    !attachmentUrl.pathname.startsWith("/api/")
  ) {
    return null;
  }

  const response = await axios.get<Blob>(attachmentUrl.href, {
    headers: { Authorization: `Bearer ${getToken()}` },
    responseType: "blob",
    signal,
  });

  return response.data;
};

// ============================================================
// Add new Expense
// ============================================================
export const addExpenseService = async (
  payload: FormData,
): Promise<BalanceMutationResponse<ExpenseResponse>> => {
  try {
    const token = getToken();

    const response = await axios.post<BalanceMutationResponse<ExpenseResponse>>(
      `${BASE_URL}/api/expenses`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        withCredentials: true,
      },
    );

    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Failed to add expenses",
    );
  }
};

// ============================================================
// Get all Expenses
// ============================================================
export const getExpenseService = async (): Promise<ExpenseResponse[]> => {
  try {
    const token = getToken();

    const response = await axios.get(`${BASE_URL}/api/expenses`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    // Safely extract array from response
    const expenses: ExpenseResponse[] = response.data?.data || [];
    const currencySymbol = response.data?.symbol || "NPR";

    // Attach currency symbol to each expense
    const expensesWithCurrency = expenses.map((expense) => ({
      ...expense,
      symbol: currencySymbol,
    }));

    // Sort by id ascending if array is not empty
    if (expensesWithCurrency.length > 0) {
      expensesWithCurrency.sort((a, b) => a.id - b.id);
    }

    return expensesWithCurrency;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Failed to fetch expenses",
    );
  }
};

// ============================================================
// Delete Expense
// ============================================================
export const deleteExpenseService = async (sn: string): Promise<void> => {
  try {
    const token = getToken();

    await axios.delete(`${BASE_URL}/api/expenses/delete/${sn}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Failed to delete expense",
    );
  }
};

// ============================================================
// Update Expense
// ============================================================
export const updateExpenseService = async (
  sn: string,
  payload: FormData,
): Promise<BalanceMutationResponse<ExpenseResponse>> => {
  try {
    const token = getToken();

    const response = await axios.put<BalanceMutationResponse<ExpenseResponse>>(
      `${BASE_URL}/api/expenses/update/${sn}`,
      payload,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        withCredentials: true,
      },
    );

    return response.data;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Failed to update expense",
    );
  }
};
// ============================================================
// Get Expense By Date Range
// ============================================================
export const getExpenseByDateRangeService = async (
  from?: string,
  to?: string,
  category?: string,
): Promise<ExpenseResponse[]> => {
  try {
    const token = getToken();

    const params: any = {};

    if (from && to) {
      params.start_date = from;
      params.end_date = to;
    }

    if (category) {
      params.expense_category = category;
    }

    const response = await axios.get(`${BASE_URL}/api/expenses`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      params,
    });

    // Safely extract array from response
    const expenses: ExpenseResponse[] = response.data?.data || [];

    const currencySymbol = response.data?.symbol || "NPR";

    // Attach currency symbol to each expense
    const expensesWithCurrency = expenses.map((expense) => ({
      ...expense,
      symbol: currencySymbol,
    }));

    return expensesWithCurrency;
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Failed to fetch expenses by date range",
    );
  }
};

// ============================================================
// Get Total Expenses
// ============================================================
export const getTotalExpenseService = async (): Promise<number> => {
  try {
    const token = getToken();

    const response = await axios.get<TotalExpenseResponse>(
      `${BASE_URL}/api/expenses/total`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        withCredentials: true,
      },
    );

    return Number(response.data.total_expenses || 0);
  } catch (error: any) {
    console.error("Failed to fetch total expenses:", error);

    throw new Error(
      error.response?.data?.message ||
        error.message ||
        "Failed to fetch total expenses",
    );
  }
};
