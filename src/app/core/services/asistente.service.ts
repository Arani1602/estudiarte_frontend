import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { MensajeAsistente, RespuestaApi } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class AsistenteService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/asistente`;

  /** Conversación reciente (incluye el saludo del día). */
  conversacion(): Observable<MensajeAsistente[]> {
    return this.http.get<RespuestaApi<MensajeAsistente[]>>(this.url).pipe(map((r) => r.datos));
  }

  /** Envía texto libre o una opción; devuelve [mensaje del usuario, respuesta]. */
  enviar(cuerpo: { texto: string } | { opcion: string }): Observable<MensajeAsistente[]> {
    return this.http
      .post<RespuestaApi<MensajeAsistente[]>>(`${this.url}/mensajes`, cuerpo)
      .pipe(map((r) => r.datos));
  }

  borrarHistorial(): Observable<void> {
    return this.http.delete<void>(`${this.url}/mensajes`);
  }
}
