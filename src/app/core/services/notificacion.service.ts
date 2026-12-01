import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Aviso, Avisos, RespuestaApi } from '../models/api.models';
import { AuthService } from './auth.service';

/** Tiempo mínimo entre dos consultas automáticas (al navegar). */
const INTERVALO_MS = 60_000;

/**
 * Avisos de la campanita. Los genera el servidor al consultarlos; aquí solo se
 * guardan en señales para que la campanita y su panel se actualicen solos.
 */
@Injectable({ providedIn: 'root' })
export class NotificacionService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = `${environment.apiUrl}/notificaciones`;

  readonly avisos = signal<Aviso[]>([]);
  readonly noLeidas = signal(0);
  private ultimaConsulta = 0;

  constructor() {
    // Al cerrar sesión no deben quedar avisos de la cuenta anterior
    effect(() => {
      if (!this.auth.usuario()) {
        this.aplicar({ no_leidas: 0, avisos: [] });
        this.ultimaConsulta = 0;
      }
    });
  }

  /** Consulta los avisos; sin `forzar`, como máximo una vez por minuto. */
  cargar(forzar = false): void {
    if (!this.auth.usuario()) return;
    if (!forzar && Date.now() - this.ultimaConsulta < INTERVALO_MS) return;
    this.ultimaConsulta = Date.now();
    this.http
      .get<RespuestaApi<Avisos>>(this.url)
      .pipe(map((r) => r.datos))
      .subscribe({ next: (a) => this.aplicar(a), error: () => undefined }); // sin conexión: se queda lo anterior
  }

  /** Al abrir la campanita, todos quedan como leídos. */
  marcarLeidas(): void {
    if (this.noLeidas() === 0) return;
    this.noLeidas.set(0); // se refleja de inmediato en la campanita
    this.http
      .put<RespuestaApi<Avisos>>(`${this.url}/leidas`, {})
      .pipe(map((r) => r.datos))
      .subscribe({ next: (a) => this.aplicar(a), error: () => undefined });
  }

  private aplicar(a: Avisos): void {
    this.avisos.set(a.avisos);
    this.noLeidas.set(a.no_leidas);
  }
}
