import axios from "axios";
import apiClient from "@/app/services/apiClient";
import BASE_URL from "@/app/urlConfig/urlConfig";

async function postReset<T>(route: string, payload: Record<string, string>): Promise<T> {
  try {
    const { data } = await apiClient.post<T>(`${BASE_URL}/api/${route}`, payload, {
      headers: { Accept: "application/json" },
    });
    return data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 429) {
        throw new Error("Too many requests. Wait a minute and try again.");
      }

      if (error.response?.status === 422) {
        const response = error.response.data as { message?: string; errors?: Record<string, string[]> };
        const validationMessage = Object.values(response.errors ?? {}).flat()[0];
        throw new Error(validationMessage ?? response.message ?? "Check your details and try again.");
      }
    }

    throw new Error("Unable to complete this request. Please try again.");
  }
}

export const requestPasswordReset = (email: string) =>
  postReset<{ message: string }>("forgot-password", { email });

export const verifyPasswordResetCode = (email: string, otp: string) =>
  postReset<{ reset_token: string }>("verify-otp", { email, otp });

export const changeForgottenPassword = (
  email: string,
  resetToken: string,
  password: string,
  confirmation: string,
) => postReset("reset-password", {
  email,
  reset_token: resetToken,
  password,
  password_confirmation: confirmation,
});
