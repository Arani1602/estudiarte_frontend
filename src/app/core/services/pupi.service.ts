import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Armario, RespuestaApi, Usuario } from '../models/api.models';
import { AuthService } from './auth.service';

/** Armario de Pupi: accesorios desbloqueados y el que lleva puesto. */
@Injectable({ providedIn: 'root' })
export class PupiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/pupi`;

  armario(): Observable<Armario> {
    return this.http.get<RespuestaApi<Armario>>(`${this.url}/armario`).pipe(map((r) => r.datos));
  }

  /** Pone un accesorio (o null para quitarlo). El servidor valida que esté desbloqueado. */
  elegir(accesorio: string | null): Observable<Usuario> {
    return this.http.put<RespuestaApi<Usuario>>(`${this.url}/accesorio`, { accesorio }).pipe(
      map((r) => r.datos),
      tap((u) => this.auth.actualizarUsuario(u)),
    );
  }
}
