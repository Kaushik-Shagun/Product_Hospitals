import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { moduleGuard } from '@kaushik-shagun/hms-core';
import { DutiesPage } from './duties';
import { HandoverPage } from './handover';
import { NursingApi } from './nursing-api';
import { NursingPatient } from './patient';
import { MedicineRound } from './round';
import { StationPage } from './station';

const incharge: CanActivateFn = () => inject(NursingApi).isIncharge() || inject(Router).parseUrl('/');

export const routes: Routes = [
  {
    path: '',
    canActivate: [moduleGuard('nursing')],
    children: [
      { path: '', component: StationPage, title: "Nurse's station" },
      { path: 'round', component: MedicineRound, title: 'Medicine round' },
      { path: 'handover', component: HandoverPage, title: 'Shift handover' },
      { path: 'duties', component: DutiesPage, canActivate: [incharge], title: 'Duty list' },
      { path: ':id', component: NursingPatient, title: 'Patient chart' },
    ],
  },
  { path: '**', redirectTo: '' },
];
