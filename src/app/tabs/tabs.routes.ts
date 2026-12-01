import type { Routes } from '@angular/router';

import { TabsPage } from './tabs.page';

export const routes: Routes = [
  {
    path: '',
    component: TabsPage,
    children: [
      {
        path: 'inicio',
        loadComponent: () => import('../pages/inicio/inicio.page').then((m) => m.InicioPage),
      },
      {
        path: 'checkin',
        loadComponent: () => import('../pages/checkin/checkin.page').then((m) => m.CheckinPage),
      },
      {
        path: 'asistente',
        loadComponent: () => import('../pages/asistente/asistente.page').then((m) => m.AsistentePage),
      },
      {
        path: 'calma',
        loadComponent: () => import('../pages/calma/calma.page').then((m) => m.CalmaPage),
      },
      {
        path: 'progreso',
        loadComponent: () => import('../pages/progreso/progreso.page').then((m) => m.ProgresoPage),
      },
      { path: '', redirectTo: 'inicio', pathMatch: 'full' },
    ],
  },
];
