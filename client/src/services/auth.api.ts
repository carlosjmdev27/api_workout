import type {
  AuthResponse,
  ForgotPasswordInput,
  IdentityUpdate,
  IdentityUpdateResponse,
  LoginInput,
  PasswordChange,
  PasswordChangeResponse,
  RegisterInput,
  RegisterResponse,
  ResendVerificationInput,
  ResetPasswordInput,
  User,
} from '@gym/shared';
import { request, requestVoidWithBody } from './http-client';

export const authApi = {
  register: (input: RegisterInput): Promise<RegisterResponse> => request('POST', '/auth/register', input),
  login: (input: LoginInput): Promise<AuthResponse> => request('POST', '/auth/login', input),
  /** Always succeeds (202) whether or not the account exists. */
  resendVerification: (input: ResendVerificationInput): Promise<void> =>
    requestVoidWithBody('POST', '/auth/resend-verification', input),
  /** Always succeeds (202) whether or not the email is registered. */
  forgotPassword: (input: ForgotPasswordInput): Promise<void> => requestVoidWithBody('POST', '/auth/forgot-password', input),
  resetPassword: (input: ResetPasswordInput): Promise<void> => requestVoidWithBody('POST', '/auth/reset-password', input),
  me: (): Promise<User> => request('GET', '/auth/me'),
  updateIdentity: (input: IdentityUpdate): Promise<IdentityUpdateResponse> => request('PUT', '/auth/identity', input),
  /** The other sessions are closed; the answer carries a new token for this device. */
  changePassword: (input: PasswordChange): Promise<PasswordChangeResponse> => request('PUT', '/auth/password', input),
};
