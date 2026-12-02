import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import type { IdentityUpdate, PasswordChange } from '@gym/shared';
import { authApi } from '../../services/auth.api';
import { setToken } from '../../services/auth-token';
import { useAuth } from '../auth/auth-context';

/**
 * Saves username + email; the header's "@username" updates at once (AuthContext).
 * A new email that must be confirmed again closes the session: go to the login and explain why.
 */
export function useUpdateIdentity() {
  const { updateUser, logout } = useAuth();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (input: IdentityUpdate) => authApi.updateIdentity(input),
    onSuccess: ({ user, reverificationRequired, emailSent }) => {
      if (!reverificationRequired) return updateUser(user);
      logout();
      navigate(`/login?emailChanged=${emailSent ? 'sent' : 'failed'}`, { replace: true });
    },
  });
}

/** The API closes every other session and returns a new token: keep this device logged in. */
export function useChangePassword() {
  return useMutation({
    mutationFn: (input: PasswordChange) => authApi.changePassword(input),
    onSuccess: ({ token }) => setToken(token),
  });
}
