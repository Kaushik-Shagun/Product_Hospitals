import { Routes } from '@angular/router';
import { roleGuard } from '@kaushik-shagun/hms-core';
import { Home } from './home';
import { Login } from './login';
import { NoAccess } from './no-access';
import { Users } from './users';

export const routes: Routes = [
  { path: '', component: Home, canActivate: [roleGuard()] },
  { path: 'users', component: Users, canActivate: [roleGuard('client_admin')] },
  { path: 'profile', canActivate: [roleGuard()], loadComponent: () => import('@kaushik-shagun/hms-ui').then((m) => m.ProfilePage) },
  { path: 'login', component: Login },
  { path: 'no-access', component: NoAccess },
  { path: '**', redirectTo: '' },
];
