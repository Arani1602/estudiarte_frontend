import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, of, tap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';
import { ConexionService, PREFIJO_COPIA } from '../services/conexion.service';

/** Consultas que se pueden mostrar sin internet (las demás, como el chat, necesitan conexión). */
const CON_COPIA = ['/inicio', '/checkins', '/factores', '/eventos', '/progreso', '/perfil', '/pupi/armario', '/estudio/plan', '/notificaciones'];

/**
 * Modo sin conexión (lectura): cada respuesta GET de la lista se guarda en el dispositivo,
 * separada por usuario. Si después falla por falta de red, se responde con esa copia.
 * Así Inicio, Agenda, Progreso y el check-in muestran los últimos datos conocidos.
 */
export const copiaLocalInterceptor: HttpInterceptorFn = (req, next) => {
  const conexion = inject(ConexionService);
  const usuario = inject(AuthService).usuario();

  const ruta = req.url.startsWith(environment.apiUrl) ? req.url.slice(environment.apiUrl.length) : null;
  const esApi = ruta !== null;
  const conCopia = esApi && req.method === 'GET' && usuario && CON_COPIA.some((r) => ruta === r || ruta.startsWith(r + '/') || ruta.startsWith(r + '?'));
  const clave = conCopia ? `${PREFIJO_COPIA}${usuario.id}.${req.urlWithParams.slice(environment.apiUrl.length)}` : null;

  return next(req).pipe(
    tap((evento) => {
      if (!(evento instanceof HttpResponse)) return;
      if (esApi) conexion.marcar(true);
      if (clave) guardar(clave, evento.body);
    }),
    catchError((err: HttpErrorResponse) => {
      if (esApi && err.status === 0) {
        conexion.marcar(false);
        const copia = clave ? leer(clave) : undefined;
        if (copia !== undefined) return of(new HttpResponse({ status: 200, body: copia, url: req.urlWithParams }));
      }
      return throwError(() => err);
    }),
  );
};

function guardar(clave: string, cuerpo: unknown): void {
  try {
    localStorage.setItem(clave, JSON.stringify(cuerpo));
  } catch {
    /* almacenamiento lleno o no disponible: simplemente no hay copia */
  }
}

function leer(clave: string): unknown {
  try {
    const texto = localStorage.getItem(clave);
    return texto === null ? undefined : JSON.parse(texto);
  } catch {
    return undefined;
  }
}
