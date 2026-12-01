import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

/**
 * Agrega el token a cada petición hacia la API.
 * Si el servidor responde 401 (sesión vencida o inválida), cierra la sesión local.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token;
  const esApi = req.url.startsWith(environment.apiUrl);

  if (token && esApi) {
    req = req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      const esAcceso = req.url.includes('/auth/');
      if (err.status === 401 && esApi && token && !esAcceso) {
        auth.cerrarSesionLocal();
      }
      return throwError(() => err);
    }),
  );
};
