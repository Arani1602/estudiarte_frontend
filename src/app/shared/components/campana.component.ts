import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { IonIcon, PopoverController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  calendarOutline,
  happyOutline,
  moonOutline,
  notifications,
  notificationsOutline,
  schoolOutline,
  sparklesOutline,
} from 'ionicons/icons';

import { Aviso } from '../../core/models/api.models';
import { NotificacionService } from '../../core/services/notificacion.service';
import { PupiComponent } from './pupi.component';

const ICONOS: Record<string, string> = {
  checkin: 'happy-outline',
  evento: 'calendar-outline',
  carga: 'alert-circle-outline',
  dormir: 'moon-outline',
  logro: 'sparkles-outline',
  estudio: 'school-outline',
};

/** "hace 5 min", "hace 2 h", "ayer"… (las fechas vienen en la hora del estudiante). */
function hace(fecha: string): string {
  const minutos = Math.max(0, Math.round((Date.now() - new Date(fecha.replace(' ', 'T')).getTime()) / 60_000));
  if (minutos < 1) return 'hace un momento';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? 'ayer' : `hace ${dias} días`;
}

// =====================================================================
//  Panel con la lista de avisos (se abre como popover)
// =====================================================================
@Component({
  selector: 'app-avisos',
  imports: [IonIcon, PupiComponent],
  template: `
    <div class="avisos">
      <h2>Avisos</h2>
      @if (servicio.avisos().length) {
        <ul>
          @for (a of servicio.avisos(); track a.id) {
            <li>
              <button type="button" class="aviso" [class.aviso--nuevo]="nuevos.has(a.id)" (click)="abrir(a)">
                <ion-icon [name]="icono(a)" aria-hidden="true"></ion-icon>
                <span class="aviso__texto">
                  <strong>{{ a.titulo }}</strong>
                  <span>{{ a.texto }}</span>
                  <small>{{ cuando(a) }}</small>
                </span>
                @if (nuevos.has(a.id)) {
                  <span class="aviso__punto" aria-label="Nuevo"></span>
                }
              </button>
            </li>
          }
        </ul>
      } @else {
        <div class="vacio">
          <app-pupi estado="tranquilo" etapa="brote" [tamano]="64" [animado]="false" />
          <p>Todo tranquilo por aquí. Pupi te avisará cuando haya algo importante.</p>
        </div>
      }
    </div>
  `,
  styles: `
    .avisos {
      padding: 14px 10px 10px;
      max-height: min(70vh, 520px);
      overflow-y: auto;
    }
    h2 {
      margin: 0 6px 10px;
      font-size: 1.05rem;
      font-weight: 900;
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .aviso {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      width: 100%;
      padding: 10px;
      border: 0;
      border-radius: var(--ea-radio-sm);
      background: transparent;
      color: var(--ea-texto);
      font-family: inherit;
      text-align: left;
      cursor: pointer;

      &:hover {
        background: var(--ea-superficie);
      }
      &--nuevo {
        background: var(--ea-menta);
      }
      > ion-icon {
        flex-shrink: 0;
        padding: 7px;
        border-radius: 50%;
        font-size: 18px;
        background: var(--ea-superficie);
        color: var(--ea-bosque);
      }
      &__texto {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        font-size: 0.85rem;
      }
      &__texto small {
        font-size: 0.72rem;
        color: var(--ea-texto-suave);
      }
      &__punto {
        flex-shrink: 0;
        width: 8px;
        height: 8px;
        margin-top: 6px;
        border-radius: 50%;
        background: var(--ea-bosque);
      }
    }
    .vacio {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 8px 12px 14px;
      text-align: center;

      p {
        margin: 0;
        font-size: 0.85rem;
        color: var(--ea-texto-suave);
      }
    }
  `,
})
export class AvisosComponent {
  readonly servicio = inject(NotificacionService);
  private readonly ventana = inject(PopoverController);
  private readonly router = inject(Router);

  /** Los que estaban sin leer al abrir el panel se resaltan mientras siga abierto. */
  readonly nuevos = new Set(
    this.servicio
      .avisos()
      .filter((a) => !a.leida)
      .map((a) => a.id),
  );

  constructor() {
    this.servicio.marcarLeidas();
  }

  icono(a: Aviso): string {
    return ICONOS[a.tipo] ?? 'notifications-outline';
  }

  cuando(a: Aviso): string {
    return hace(a.creado_en);
  }

  async abrir(a: Aviso): Promise<void> {
    await this.ventana.dismiss();
    if (a.ruta) await this.router.navigateByUrl(a.ruta);
  }
}

// =====================================================================
//  Botón de la campanita con el número de avisos sin leer
// =====================================================================
@Component({
  selector: 'app-campana',
  imports: [IonIcon],
  template: `
    <button
      type="button"
      class="campana"
      [class.campana--oscura]="tono() === 'oscuro'"
      (click)="abrir($event)"
      [attr.aria-label]="servicio.noLeidas() ? 'Avisos: ' + servicio.noLeidas() + ' sin leer' : 'Avisos'"
    >
      <ion-icon [name]="servicio.noLeidas() ? 'notifications' : 'notifications-outline'" aria-hidden="true"></ion-icon>
      @if (servicio.noLeidas()) {
        <span class="campana__numero" aria-hidden="true">{{ servicio.noLeidas() > 9 ? '9+' : servicio.noLeidas() }}</span>
      }
    </button>
  `,
  styles: `
    :host {
      display: inline-flex;
    }
    .campana {
      position: relative;
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: color-mix(in srgb, var(--ea-fondo) 70%, transparent);
      color: var(--ea-bosque);
      cursor: pointer;

      ion-icon {
        font-size: 22px;
      }

      // Sobre el menú lateral (siempre oscuro)
      &--oscura {
        background: rgba(221, 235, 211, 0.12);
        color: #ddebd3;
      }
    }
    .campana__numero {
      position: absolute;
      top: 2px;
      right: 0;
      min-width: 18px;
      height: 18px;
      padding: 0 4px;
      box-sizing: border-box;
      border-radius: 9px;
      background: #c4553f;
      color: #fff;
      font-size: 0.68rem;
      font-weight: 900;
      line-height: 18px;
      text-align: center;
    }
  `,
})
export class CampanaComponent {
  readonly servicio = inject(NotificacionService);
  private readonly popover = inject(PopoverController);

  /** "oscuro" cuando va sobre el menú lateral. */
  readonly tono = input<'claro' | 'oscuro'>('claro');

  constructor() {
    addIcons({
      notifications,
      notificationsOutline,
      happyOutline,
      calendarOutline,
      alertCircleOutline,
      moonOutline,
      sparklesOutline,
      schoolOutline,
    });
    this.servicio.cargar();
  }

  async abrir(evento: Event): Promise<void> {
    const p = await this.popover.create({
      component: AvisosComponent,
      event: evento,
      cssClass: 'popover-avisos',
      // En el menú lateral se abre hacia la derecha (sobre el contenido); en el celular, hacia abajo
      side: this.tono() === 'oscuro' ? 'end' : 'bottom',
      alignment: this.tono() === 'oscuro' ? 'start' : 'end',
    });
    await p.present();
  }
}
