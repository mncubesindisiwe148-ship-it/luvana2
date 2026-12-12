import { Routes } from '@angular/router';
import { authGuard, completeGuard, guestGuard } from './core/guards';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/landing.component').then((m) => m.LandingComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'forgot',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/forgot.component').then((m) => m.ForgotComponent),
  },
  {
    path: 'verify',
    loadComponent: () => import('./pages/verify.component').then((m) => m.VerifyComponent),
  },
  {
    path: 'onboarding',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/onboarding.component').then((m) => m.OnboardingComponent),
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/onboarding.component').then((m) => m.OnboardingComponent),
  },
  {
    path: 'discover',
    canActivate: [authGuard, completeGuard],
    loadComponent: () => import('./pages/discover.component').then((m) => m.DiscoverComponent),
  },
  {
    path: 'likes',
    canActivate: [authGuard, completeGuard],
    loadComponent: () => import('./pages/likes.component').then((m) => m.LikesComponent),
  },
  {
    path: 'matches',
    canActivate: [authGuard, completeGuard],
    loadComponent: () => import('./pages/matches.component').then((m) => m.MatchesComponent),
  },
  {
    path: 'surprise',
    canActivate: [authGuard, completeGuard],
    loadComponent: () => import('./pages/surprise.component').then((m) => m.SurpriseComponent),
  },
  {
    path: 'chat/:id',
    canActivate: [authGuard, completeGuard],
    loadComponent: () => import('./pages/chat.component').then((m) => m.ChatComponent),
  },
  { path: '**', redirectTo: '' },
];
