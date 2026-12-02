import axios from "axios";
import BASE_URL from "@/app/urlConfig/urlConfig";
import { LoginPayload, LoginResponse } from "../types/loginType";

export class AccountDisabledError extends Error {}
export class InvalidCredentialsError extends Error {}

export const loginService = async (payload: LoginPayload): Promise<LoginResponse> => {
  try {
    const response = await axios.post<LoginResponse>(
      `${BASE_URL}/api/login`,
      payload,
      {
        headers: { "Content-Type": "application/json" },
        withCredentials: true,
      }
    );
    return response.data;
  } catch (error: unknown) {
    if (axios.isAxiosError<{ code?: string; message?: string }>(error)) {
      if (error.response?.status === 403 && error.response.data?.code === "ACCOUNT_DISABLED") {
        throw new AccountDisabledError(error.response.data.message ?? "This account is disabled.");
      }

      if (error.response?.status === 401) {
        throw new InvalidCredentialsError();
      }

      throw new Error(error.response?.data?.message || "Login failed");
    }

    throw error;
  }
};
