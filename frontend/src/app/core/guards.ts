import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Must be signed in. */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.hasToken()) {
    return router.parseUrl('/login');
  }
  const me = await auth.ensureMe();
  return me ? true : router.parseUrl('/login');
};

/** Must have a finished profile INCLUDING a voice note. */
export const completeGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const me = await auth.ensureMe();
  if (!me) {
    return router.parseUrl('/login');
  }
  return me.profileComplete ? true : router.parseUrl('/onboarding');
};

/** Landing, login and register are for signed-out visitors only. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.hasToken() ? router.parseUrl('/discover') : true;
};
