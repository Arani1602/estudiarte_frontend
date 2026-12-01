import { Injectable, signal } from '@angular/core';

/** Prefijo de las copias locales de datos (modo sin conexión). */
export const PREFIJO_COPIA = 'estudiarte.copia.';

/**
 * ¿Hay conexión con el servidor? Se combina lo que dice el navegador (online/offline)
 * con lo que observan las peticiones: si una falla por red, se considera sin conexión
 * hasta que otra responda bien.
 */
@Injectable({ providedIn: 'root' })
export class ConexionService {
  readonly enLinea = signal(navigator.onLine);

  constructor() {
    window.addEventListener('online', () => this.enLinea.set(true));
    window.addEventListener('offline', () => this.enLinea.set(false));
  }

  marcar(enLinea: boolean): void {
    if (this.enLinea() !== enLinea) this.enLinea.set(enLinea);
  }
}
