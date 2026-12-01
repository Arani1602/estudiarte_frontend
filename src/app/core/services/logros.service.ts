import { Injectable, inject } from '@angular/core';
import { ModalController } from '@ionic/angular';

import { CrecimientoComponent, Logro } from '../../shared/components/crecimiento.component';
import { EtapaPupi, etapaPorRacha } from '../../shared/components/pupi.component';
import { AuthService } from './auth.service';

const ORDEN_ETAPAS: EtapaPupi[] = ['semilla', 'brote', 'planta', 'graduado'];

/**
 * Check-ins necesarios para cada accesorio.
 * Debe coincidir con PupiController::ACCESORIOS del backend (que es quien valida).
 */
const ACCESORIOS = [
  { clave: 'bufanda', nombre: 'una bufanda', requiere: 3 },
  { clave: 'gorro', nombre: 'un gorro tejido', requiere: 7 },
  { clave: 'audifonos', nombre: 'unos audífonos', requiere: 15 },
  { clave: 'corona', nombre: 'una corona de flores', requiere: 30 },
] as const;

interface Guardado {
  etapa: number;
  total: number;
}

/**
 * Detecta cuando Pupi cambia de etapa o se desbloquea un accesorio
 * y muestra la pantalla de celebración. Recuerda lo último que vio cada estudiante.
 */
@Injectable({ providedIn: 'root' })
export class LogrosService {
  private readonly modal = inject(ModalController);
  private readonly auth = inject(AuthService);
  private mostrando = false;

  async verificar(datos: { racha: number; total_checkins: number }): Promise<void> {
    const usuario = this.auth.usuario();
    if (!usuario || this.mostrando) return;

    const clave = `estudiarte.logros.${usuario.id}`;
    const etapa = etapaPorRacha(datos.racha);
    const actual: Guardado = { etapa: ORDEN_ETAPAS.indexOf(etapa), total: datos.total_checkins };
    const previo = leer(clave);
    guardar(clave, actual);

    // Primera vez en este dispositivo: solo se registra el punto de partida
    if (!previo) return;

    let logro: Logro | null = null;
    if (actual.etapa > previo.etapa) {
      logro = { tipo: 'etapa', etapa, racha: datos.racha };
    } else {
      const nuevo = ACCESORIOS.find((a) => previo.total < a.requiere && actual.total >= a.requiere);
      if (nuevo) logro = { tipo: 'accesorio', accesorio: nuevo.clave, nombre: nuevo.nombre, etapa };
    }
    if (!logro) return;

    this.mostrando = true;
    const m = await this.modal.create({
      component: CrecimientoComponent,
      componentProps: { logro },
      cssClass: 'modal-celebracion',
    });
    await m.present();
    await m.onDidDismiss();
    this.mostrando = false;
  }
}

function leer(clave: string): Guardado | null {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? 'null');
  } catch {
    return null;
  }
}

function guardar(clave: string, valor: Guardado): void {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    /* sin almacenamiento: no se recuerdan los logros vistos */
  }
}
