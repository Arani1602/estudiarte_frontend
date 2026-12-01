import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Periodo, Progreso, RespuestaApi } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ProgresoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/progreso`;

  obtener(periodo: Periodo): Observable<Progreso> {
    return this.http
      .get<RespuestaApi<Progreso>>(this.url, { params: { periodo } })
      .pipe(map((r) => r.datos));
  }
}
