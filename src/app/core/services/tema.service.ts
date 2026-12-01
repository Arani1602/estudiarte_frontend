import { Injectable, signal } from '@angular/core';

export type PreferenciaTema = 'claro' | 'oscuro' | 'sistema';
export type TamanoLetra = 'normal' | 'grande' | 'muy-grande';

const CLAVE_LETRA = 'estudiarte.letra';

/** Tamaño base del texto (Ionic usa unidades rem, así que todo escala). */
const TAMANOS: Record<TamanoLetra, string> = { normal: '100%', grande: '112.5%', 'muy-grande': '125%' };

/** Misma clave que lee el script de index.html para aplicar el tema antes de cargar la app. */
const CLAVE = 'estudiarte.tema';

const COLOR_BARRA = { claro: '#ddebd3', oscuro: '#141c17' };

/**
 * Apariencia de la app: claro (por defecto), oscuro o automático (según el teléfono).
 * La preferencia se guarda solo en este dispositivo.
 */
@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly consulta = window.matchMedia('(prefers-color-scheme: dark)');

  readonly preferencia = signal<PreferenciaTema>(leerPreferencia());
  readonly letra = signal<TamanoLetra>(leerLetra());

  constructor() {
    this.aplicar();
    // En modo automático, reacciona si el teléfono cambia de tema
    this.consulta.addEventListener('change', () => {
      if (this.preferencia() === 'sistema') this.aplicar();
    });
  }

  cambiarLetra(letra: TamanoLetra): void {
    this.letra.set(letra);
    try {
      localStorage.setItem(CLAVE_LETRA, letra);
    } catch {
      /* sin almacenamiento: el cambio dura solo esta sesión */
    }
    this.aplicar();
  }

  cambiar(preferencia: PreferenciaTema): void {
    this.preferencia.set(preferencia);
    try {
      localStorage.setItem(CLAVE, preferencia);
    } catch {
      /* sin almacenamiento: el cambio dura solo esta sesión */
    }
    this.aplicar();
  }

  private aplicar(): void {
    const p = this.preferencia();
    const oscuro = p === 'oscuro' || (p === 'sistema' && this.consulta.matches);
    const html = document.documentElement;

    html.classList.toggle('ion-palette-dark', oscuro);
    html.style.fontSize = TAMANOS[this.letra()];
    html.style.colorScheme = oscuro ? 'dark' : 'light';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', oscuro ? COLOR_BARRA.oscuro : COLOR_BARRA.claro);
  }
}

function leerPreferencia(): PreferenciaTema {
  try {
    const v = localStorage.getItem(CLAVE);
    return v === 'oscuro' || v === 'sistema' ? v : 'claro';
  } catch {
    return 'claro';
  }
}

function leerLetra(): TamanoLetra {
  try {
    const v = localStorage.getItem(CLAVE_LETRA);
    return v === 'grande' || v === 'muy-grande' ? v : 'normal';
  } catch {
    return 'normal';
  }
}
