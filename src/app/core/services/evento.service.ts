import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { DatosEvento, Evento, RespuestaApi } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class EventoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/eventos`;

  listar(): Observable<Evento[]> {
    return this.http.get<RespuestaApi<Evento[]>>(this.url).pipe(map((r) => r.datos));
  }

  crear(datos: DatosEvento): Observable<Evento> {
    return this.http.post<RespuestaApi<Evento>>(this.url, datos).pipe(map((r) => r.datos));
  }

  actualizar(id: number, datos: DatosEvento): Observable<Evento> {
    return this.http.put<RespuestaApi<Evento>>(`${this.url}/${id}`, datos).pipe(map((r) => r.datos));
  }

  marcarCompletado(id: number, completado: boolean): Observable<Evento> {
    return this.http
      .put<RespuestaApi<Evento>>(`${this.url}/${id}/completado`, { completado })
      .pipe(map((r) => r.datos));
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
