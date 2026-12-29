import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { moduleGuard } from '@kaushik-shagun/hms-core';
import { AdmissionApi } from './admission-api';
import { Admit } from './admit';
import { AdmissionList } from './list';
import { AdmissionView } from './view';

const desk: CanActivateFn = () => inject(AdmissionApi).canAdmit() || inject(Router).parseUrl('/');

export const routes: Routes = [
  {
    path: '',
    canActivate: [moduleGuard('ipd')],
    children: [
      {
        path: '',
        component: AdmissionList,
        title: 'In-patients',
        children: [{ path: 'new', component: Admit, canActivate: [desk], title: 'Admit a patient' }],
      },
      { path: ':id', component: AdmissionView, title: 'Admission' },
    ],
  },
  { path: '**', redirectTo: '' },
];
