import { inject } from '@angular/core';
import { CanActivateFn, Routes } from '@angular/router';
import { AuthService, moduleGuard } from '@kaushik-shagun/hms-core';
import { HospitalSummary } from './summary';

const wardModule: CanActivateFn = (route, state) =>
  moduleGuard(inject(AuthService).hasModule('ipd') ? 'ipd' : 'nursing')(route, state);

export const routes: Routes = [
  {
    path: '',
    canActivate: [wardModule],
    children: [{ path: '', component: HospitalSummary, title: 'Hospital reports' }],
  },
  { path: '**', redirectTo: '' },
];
