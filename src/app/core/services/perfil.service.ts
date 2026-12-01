import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { DatosCambioPassword, DatosPerfil, RespuestaApi, Usuario } from '../models/api.models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/perfil`;

  obtener(): Observable<Usuario> {
    return this.http.get<RespuestaApi<Usuario>>(this.url).pipe(
      map((r) => r.datos),
      tap((u) => this.auth.actualizarUsuario(u)),
    );
  }

  actualizar(datos: DatosPerfil): Observable<Usuario> {
    return this.http.put<RespuestaApi<Usuario>>(this.url, datos).pipe(
      map((r) => r.datos),
      tap((u) => this.auth.actualizarUsuario(u)),
    );
  }

  cambiarPassword(datos: DatosCambioPassword): Observable<void> {
    return this.http.put<void>(`${this.url}/password`, datos);
  }

  /** Meta de sueño: hora de dormir (HH:MM) o null para quitarla. */
  metaSueno(horaDormir: string | null): Observable<Usuario> {
    return this.http.put<RespuestaApi<Usuario>>(`${this.url}/meta-sueno`, { hora_dormir: horaDormir }).pipe(
      map((r) => r.datos),
      tap((u) => this.auth.actualizarUsuario(u)),
    );
  }

  eliminarCuenta(password: string): Observable<void> {
    return this.http.delete<void>(this.url, { body: { password } });
  }
}
