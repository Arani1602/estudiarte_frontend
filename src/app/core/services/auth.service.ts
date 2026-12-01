import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';

import { environment } from '../../../environments/environment';
import { DatosLogin, DatosRegistro, RespuestaApi, Sesion, Usuario } from '../models/api.models';
import { PREFIJO_COPIA } from './conexion.service';

const CLAVE_TOKEN = 'estudiarte.token';
const CLAVE_USUARIO = 'estudiarte.usuario';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly url = environment.apiUrl;

  private readonly _usuario = signal<Usuario | null>(leerUsuarioGuardado());

  /** Usuario con sesión iniciada (se conserva al recargar o sin conexión). */
  readonly usuario = this._usuario.asReadonly();
  readonly autenticado = computed(() => this._usuario() !== null && this.token !== null);

  get token(): string | null {
    return localStorage.getItem(CLAVE_TOKEN);
  }

  login(datos: DatosLogin): Observable<Usuario> {
    return this.http.post<RespuestaApi<Sesion>>(`${this.url}/auth/login`, datos).pipe(
      map((r) => r.datos),
      tap((sesion) => this.guardarSesion(sesion)),
      map((sesion) => sesion.usuario),
    );
  }

  registro(datos: DatosRegistro): Observable<Usuario> {
    return this.http.post<RespuestaApi<Sesion>>(`${this.url}/auth/registro`, datos).pipe(
      map((r) => r.datos),
      tap((sesion) => this.guardarSesion(sesion)),
      map((sesion) => sesion.usuario),
    );
  }

  /** Cierra la sesión en el servidor (si hay conexión) y en el dispositivo. */
  logout(): void {
    if (this.token) {
      this.http.post(`${this.url}/auth/logout`, {}).subscribe({ error: () => undefined });
    }
    this.cerrarSesionLocal();
  }

  /** Borra los datos de sesión del dispositivo y vuelve al login. */
  cerrarSesionLocal(): void {
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_USUARIO);
    // Las copias para el modo sin conexión no deben quedar para la siguiente persona
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIJO_COPIA))
      .forEach((k) => localStorage.removeItem(k));
    this._usuario.set(null);
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  actualizarUsuario(usuario: Usuario): void {
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
    this._usuario.set(usuario);
  }

  private guardarSesion(sesion: Sesion): void {
    localStorage.setItem(CLAVE_TOKEN, sesion.token);
    this.actualizarUsuario(sesion.usuario);
  }
}

function leerUsuarioGuardado(): Usuario | null {
  try {
    const crudo = localStorage.getItem(CLAVE_USUARIO);
    return crudo ? (JSON.parse(crudo) as Usuario) : null;
  } catch {
    return null;
  }
}
