import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { moduleGuard } from '@kaushik-shagun/hms-core';
import { BedTypes } from './bed-types';
import { Beds } from './beds';
import { Board } from './board';
import { IpdApi } from './ipd-api';
import { Settings } from './settings';
import { Wards } from './wards';

const managers: CanActivateFn = () => inject(IpdApi).canSetUp() || inject(Router).parseUrl('/');

export const routes: Routes = [
  {
    path: '',
    canActivate: [moduleGuard('ipd')],
    children: [
      { path: '', component: Board, title: 'Bed board' },
      {
        path: '',
        canActivate: [managers],
        children: [
          { path: 'wards', component: Wards, title: 'Wards and rooms' },
          { path: 'beds', component: Beds, title: 'Beds' },
          { path: 'bed-types', component: BedTypes, title: 'Bed types' },
          { path: 'settings', component: Settings, title: 'Settings' },
        ],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
