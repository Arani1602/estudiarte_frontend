import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { DatosEvento, Evento, RespuestaApi } from '../models/api.models';
import { ColaService } from './cola.service';

/** ¿Falló por falta de conexión? (no por un error del servidor o de validación) */
const sinRed = (e: unknown) => e instanceof HttpErrorResponse && e.status === 0;

@Injectable({ providedIn: 'root' })
export class EventoService {
  private readonly http = inject(HttpClient);
  private readonly cola = inject(ColaService);
  private readonly url = `${environment.apiUrl}/eventos`;

  /** La agenda incluye lo que se guardó sin conexión y aún no se envía. */
  listar(): Observable<Evento[]> {
    return this.http.get<RespuestaApi<Evento[]>>(this.url).pipe(map((r) => this.cola.aplicarEventos(r.datos)));
  }

  crear(datos: DatosEvento): Observable<Evento> {
    return this.http.post<RespuestaApi<Evento>>(this.url, datos).pipe(
      map((r) => r.datos),
      this.sinConexion((): Evento => {
        const idLocal = this.cola.idLocal();
        this.cola.agregar({ tipo: 'evento-crear', idLocal, datos });
        return { ...datos, id: idLocal, completado: false, creado_en: '', pendiente: true };
      }),
    );
  }

  actualizar(id: number, datos: DatosEvento): Observable<Evento> {
    const guardarLocal = (): Evento => {
      this.cola.agregar({ tipo: 'evento-actualizar', eventoId: id, datos });
      return { ...datos, id, completado: false, creado_en: '', pendiente: true };
    };
    if (id < 0) return of(guardarLocal()); // aún no existe en el servidor
    return this.http.put<RespuestaApi<Evento>>(`${this.url}/${id}`, datos).pipe(map((r) => r.datos), this.sinConexion(guardarLocal));
  }

  marcarCompletado(evento: Evento, completado: boolean): Observable<Evento> {
    const guardarLocal = (): Evento => {
      this.cola.agregar({ tipo: 'evento-completar', eventoId: evento.id, completado });
      return { ...evento, completado, pendiente: true };
    };
    if (evento.id < 0) return of(guardarLocal());
    return this.http
      .put<RespuestaApi<Evento>>(`${this.url}/${evento.id}/completado`, { completado })
      .pipe(map((r) => r.datos), this.sinConexion(guardarLocal));
  }

  eliminar(id: number): Observable<void> {
    if (id < 0) {
      this.cola.olvidarEvento(id); // nunca llegó al servidor: basta con olvidarlo
      return of(undefined);
    }
    return this.http
      .delete<void>(`${this.url}/${id}`)
      .pipe(this.sinConexion(() => this.cola.agregar({ tipo: 'evento-eliminar', eventoId: id })));
  }

  /** Si falla por falta de conexión, guarda el cambio en la cola y responde con el resultado esperado. */
  private sinConexion<T>(guardarLocal: () => T) {
    return catchError<T, Observable<T>>((e) => (sinRed(e) ? of(guardarLocal()) : throwError(() => e)));
  }
}
