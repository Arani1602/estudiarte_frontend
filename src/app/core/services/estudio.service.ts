import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { PlanEstudio, RespuestaApi } from '../models/api.models';

/** Sesiones de estudio con el temporizador y plan de estudio de hoy. */
@Injectable({ providedIn: 'root' })
export class EstudioService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/estudio`;

  registrar(minutos: number, eventoId: number | null): Observable<{ minutos_hoy: number; plan: PlanEstudio[] }> {
    return this.http
      .post<RespuestaApi<{ minutos_hoy: number; plan: PlanEstudio[] }>>(this.url, { minutos, evento_id: eventoId })
      .pipe(map((r) => r.datos));
  }

  plan(): Observable<PlanEstudio[]> {
    return this.http.get<RespuestaApi<PlanEstudio[]>>(`${this.url}/plan`).pipe(map((r) => r.datos));
  }
}
