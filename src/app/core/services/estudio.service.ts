import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { PlanEstudio, RespuestaApi } from '../models/api.models';
import { ColaService } from './cola.service';

/** Sesiones de estudio con el temporizador y plan de estudio de hoy. */
@Injectable({ providedIn: 'root' })
export class EstudioService {
  private readonly http = inject(HttpClient);
  private readonly cola = inject(ColaService);
  private readonly url = `${environment.apiUrl}/estudio`;

  registrar(minutos: number, eventoId: number | null): Observable<{ minutos_hoy: number; plan: PlanEstudio[] }> {
    return this.http
      .post<RespuestaApi<{ minutos_hoy: number; plan: PlanEstudio[] }>>(this.url, { minutos, evento_id: eventoId })
      .pipe(
        map((r) => r.datos),
        catchError((e) => {
          if (!(e instanceof HttpErrorResponse && e.status === 0)) return throwError(() => e);
          // Sin conexión: la sesión se guarda y se registra al volver el internet
          this.cola.agregar({ tipo: 'estudio', minutos, eventoId });
          return of({ minutos_hoy: 0, plan: [] as PlanEstudio[] });
        }),
      );
  }

  plan(): Observable<PlanEstudio[]> {
    return this.http.get<RespuestaApi<PlanEstudio[]>>(`${this.url}/plan`).pipe(map((r) => r.datos));
  }
}
