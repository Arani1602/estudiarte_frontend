import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, shareReplay, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Checkin, DatosCheckin, Factor, RespuestaApi, ResumenInicio } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class CheckinService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  private factores$?: Observable<Factor[]>;
  private factoresPorClave = new Map<string, Factor>();

  /** Catálogo de factores (se pide una sola vez por sesión de la app). */
  factores(): Observable<Factor[]> {
    this.factores$ ??= this.http.get<RespuestaApi<Factor[]>>(`${this.url}/factores`).pipe(
      map((r) => r.datos),
      tap((lista) => (this.factoresPorClave = new Map(lista.map((f) => [f.clave, f])))),
      shareReplay(1),
    );
    return this.factores$;
  }

  factor(clave: string): Factor | undefined {
    return this.factoresPorClave.get(clave);
  }

  resumenInicio(): Observable<ResumenInicio> {
    return this.http.get<RespuestaApi<ResumenInicio>>(`${this.url}/inicio`).pipe(map((r) => r.datos));
  }

  hoy(): Observable<Checkin | null> {
    return this.http.get<RespuestaApi<Checkin | null>>(`${this.url}/checkins/hoy`).pipe(map((r) => r.datos));
  }

  listar(desde?: string, hasta?: string): Observable<Checkin[]> {
    const params: Record<string, string> = {};
    if (desde) params['desde'] = desde;
    if (hasta) params['hasta'] = hasta;
    return this.http
      .get<RespuestaApi<Checkin[]>>(`${this.url}/checkins`, { params })
      .pipe(map((r) => r.datos));
  }

  crear(datos: DatosCheckin): Observable<Checkin> {
    // La fecha se toma del dispositivo, para que coincida con el día del estudiante
    const cuerpo = { ...datos, fecha: datos.fecha ?? fechaLocal() };
    return this.http.post<RespuestaApi<Checkin>>(`${this.url}/checkins`, cuerpo).pipe(map((r) => r.datos));
  }

  actualizar(id: number, datos: DatosCheckin): Observable<Checkin> {
    return this.http
      .put<RespuestaApi<Checkin>>(`${this.url}/checkins/${id}`, datos)
      .pipe(map((r) => r.datos));
  }
}

/** Fecha del dispositivo en formato AAAA-MM-DD. */
export function fechaLocal(fecha = new Date()): string {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
