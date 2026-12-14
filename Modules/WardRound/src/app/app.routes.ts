import { Routes } from '@angular/router';
import { moduleGuard } from '@kaushik-shagun/hms-core';
import { RoundList } from './list';
import { RoundPatient } from './patient';

export const routes: Routes = [
  {
    path: '',
    canActivate: [moduleGuard('ipd')],
    children: [
      { path: '', component: RoundList, title: 'Ward round' },
      { path: ':id', component: RoundPatient, title: 'In-patient' },
    ],
  },
  { path: '**', redirectTo: '' },
];
