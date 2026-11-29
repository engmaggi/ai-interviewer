import { api } from "@/lib/api/client";
import type { Profile } from "@/types/user";

import type {
  ForgotPasswordValues,
  RegisterValues,
  SignInValues,
} from "./schemas";

type WithCaptcha<T> = T & { captchaToken: string };
type MessageResponse = { message: string };

/** Browser-side calls to the backend auth endpoints. Session cookies are set by the backend. */
export const authApi = {
  login: (input: WithCaptcha<SignInValues>) =>
    api.post<Profile>("/api/auth/login", input),

  register: (input: WithCaptcha<RegisterValues>) =>
    api.post<MessageResponse>("/api/auth/register", input),

  forgotPassword: (input: WithCaptcha<ForgotPasswordValues>) =>
    api.post<MessageResponse>("/api/auth/forgot-password", input),

  /** Needs the recovery session from the emailed link. Ends every session on success. */
  resetPassword: (password: string) =>
    api.post<MessageResponse>("/api/auth/reset-password", { password }),

  resendVerification: (input: WithCaptcha<{ email: string }>) =>
    api.post<MessageResponse>("/api/auth/resend-verification", input),

  logout: () => api.post<void>("/api/auth/logout"),
};

export function verifyEmailPath(email: string) {
  return `/verify-email?email=${encodeURIComponent(email)}`;
}
