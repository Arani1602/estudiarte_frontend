import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Checkin, DatosCheckin, Factor, RespuestaApi, ResumenInicio } from '../models/api.models';
import { ColaService } from './cola.service';

/** ¿Falló por falta de conexión? (no por un error del servidor o de validación) */
const sinRed = (e: unknown) => e instanceof HttpErrorResponse && e.status === 0;

@Injectable({ providedIn: 'root' })
export class CheckinService {
  private readonly http = inject(HttpClient);
  private readonly cola = inject(ColaService);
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
    return this.http.get<RespuestaApi<ResumenInicio>>(`${this.url}/inicio`).pipe(
      map((r) => r.datos),
      // Lo guardado sin conexión se ve en Inicio como si ya estuviera enviado
      map((r) => {
        const hoy = this.cola.aplicarCheckin(r.fecha, r.checkin_hoy);
        const ultimos = r.ultimos_dias.map((d) => (d.fecha === r.fecha && hoy ? { ...d, animo: hoy.animo } : d));
        return { ...r, checkin_hoy: hoy, ultimos_dias: ultimos };
      }),
    );
  }

  hoy(): Observable<Checkin | null> {
    return this.http
      .get<RespuestaApi<Checkin | null>>(`${this.url}/checkins/hoy`)
      .pipe(map((r) => this.cola.aplicarCheckin(fechaLocal(), r.datos)));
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
    return this.http.post<RespuestaApi<Checkin>>(`${this.url}/checkins`, cuerpo).pipe(
      map((r) => r.datos),
      catchError((e) => {
        if (!sinRed(e)) return throwError(() => e);
        // Sin conexión: se guarda en el teléfono y se envía al volver el internet
        const idLocal = this.cola.idLocal();
        this.cola.agregar({ tipo: 'checkin-crear', idLocal, datos: cuerpo });
        return of(this.cola.checkinLocal(idLocal, cuerpo));
      }),
    );
  }

  actualizar(id: number, datos: DatosCheckin): Observable<Checkin> {
    const local = this.cola.checkinLocal(id, { ...datos, fecha: fechaLocal() });
    // Un check-in que aún no se envía se edita directamente en la cola
    if (id < 0 && this.cola.editarCheckinLocal(id, datos)) return of(local);
    return this.http.put<RespuestaApi<Checkin>>(`${this.url}/checkins/${id}`, datos).pipe(
      map((r) => r.datos),
      catchError((e) => {
        if (!sinRed(e)) return throwError(() => e);
        this.cola.agregar({ tipo: 'checkin-actualizar', checkinId: id, datos });
        return of(local);
      }),
    );
  }
}

/** Fecha del dispositivo en formato AAAA-MM-DD. */
export function fechaLocal(fecha = new Date()): string {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
