import { Component, computed, inject, signal } from '@angular/core';
import { IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronBack, chevronForward } from 'ionicons/icons';

import { ANIMOS, Checkin } from '../../core/models/api.models';
import { CheckinService, fechaLocal } from '../../core/services/checkin.service';

interface Celda {
  fecha: string;
  numero: number;
  animo: number | null;
  futuro: boolean;
  hoy: boolean;
}

/** Meses hacia atrás que se pueden consultar. */
const MESES_ATRAS = 12;

/**
 * Mapa de ánimo del mes: un calendario donde cada día se pinta según el ánimo
 * del check-in (escala de un solo color: más intenso = mejor día).
 */
@Component({
  selector: 'app-mapa-animo',
  imports: [IonIcon, IonSpinner],
  template: `
    <div class="cabecera">
      <h2>Mapa de ánimo</h2>
      <div class="navegacion">
        <button type="button" (click)="mover(-1)" [disabled]="desplazamiento() <= -mesesAtras" aria-label="Mes anterior">
          <ion-icon name="chevron-back" aria-hidden="true"></ion-icon>
        </button>
        <strong aria-live="polite">{{ titulo() }}</strong>
        <button type="button" (click)="mover(1)" [disabled]="desplazamiento() >= 0" aria-label="Mes siguiente">
          <ion-icon name="chevron-forward" aria-hidden="true"></ion-icon>
        </button>
      </div>
    </div>

    <p class="detalle" aria-live="polite">{{ detalle() }}</p>

    @if (error()) {
      <p class="detalle">No pudimos cargar este mes. Revisa tu conexión.</p>
    } @else {
      <div class="calendario" role="grid" [attr.aria-label]="'Ánimo de ' + titulo()" [class.calendario--cargando]="cargando()">
        @for (d of diasSemana; track $index) {
          <span class="calendario__dia-semana" aria-hidden="true">{{ d }}</span>
        }
        @for (v of huecos(); track $index) {
          <span aria-hidden="true"></span>
        }
        @for (c of celdas(); track c.fecha) {
          <button
            type="button"
            class="celda"
            [class]="'celda nivel-' + (c.animo ?? 0)"
            [class.celda--hoy]="c.hoy"
            [class.celda--futuro]="c.futuro"
            [class.celda--activa]="seleccion()?.fecha === c.fecha"
            [disabled]="c.futuro"
            [attr.aria-label]="descripcion(c)"
            (click)="seleccionar(c)"
          >
            {{ c.numero }}
          </button>
        }
      </div>
      @if (cargando()) {
        <ion-spinner name="dots" class="cargando" aria-label="Cargando"></ion-spinner>
      }
    }

    <div class="leyenda" aria-hidden="true">
      <span>Muy mal</span>
      @for (n of [1, 2, 3, 4, 5]; track n) {
        <i [class]="'nivel-' + n"></i>
      }
      <span>Muy bien</span>
    </div>
  `,
  styles: `
    :host {
      display: block;
      position: relative;
    }

    .cabecera {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;

      h2 {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 700;
      }
    }

    .navegacion {
      display: flex;
      align-items: center;
      gap: 4px;

      strong {
        min-width: 118px;
        text-align: center;
        font-size: 0.9rem;
      }

      button {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        border: 0;
        border-radius: 50%;
        background: var(--ea-superficie-2);
        color: var(--ea-bosque);
        cursor: pointer;

        &:disabled {
          opacity: 0.35;
          cursor: default;
        }
      }
    }

    .detalle {
      min-height: 1.2em;
      margin: 6px 0 10px;
      font-size: 0.85rem;
      color: var(--ea-texto-suave);
    }

    .calendario {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 4px;
      transition: opacity 0.2s;

      &--cargando {
        opacity: 0.4;
      }

      &__dia-semana {
        padding-bottom: 2px;
        text-align: center;
        font-size: 0.7rem;
        font-weight: 700;
        color: var(--ea-texto-suave);
      }
    }

    .celda {
      aspect-ratio: 1;
      max-height: 52px;
      width: 100%;
      padding: 0;
      border: 2px solid transparent;
      border-radius: 10px;
      font-family: inherit;
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--ea-texto);
      cursor: pointer;

      &--hoy {
        border-color: var(--ea-bosque);
      }

      &--activa {
        outline: 2px solid var(--ea-texto);
        outline-offset: 1px;
      }

      &--futuro {
        opacity: 0.35;
        cursor: default;
      }
    }

    /* Escala de un solo color: de la superficie al verde bosque */
    .nivel-0 {
      background: var(--ea-superficie-2);
      color: var(--ea-texto-suave);
    }
    .nivel-1 {
      background: color-mix(in srgb, var(--ea-bosque) 14%, var(--ea-superficie-2));
    }
    .nivel-2 {
      background: color-mix(in srgb, var(--ea-bosque) 32%, var(--ea-superficie-2));
    }
    .nivel-3 {
      background: color-mix(in srgb, var(--ea-bosque) 52%, var(--ea-superficie-2));
    }
    .nivel-4 {
      background: color-mix(in srgb, var(--ea-bosque) 76%, var(--ea-superficie-2));
      color: var(--ea-fondo);
    }
    .nivel-5 {
      background: var(--ea-bosque);
      color: var(--ea-fondo);
    }

    .cargando {
      position: absolute;
      left: 50%;
      top: 55%;
      transform: translate(-50%, -50%);
    }

    .leyenda {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      margin-top: 12px;
      font-size: 0.72rem;
      color: var(--ea-texto-suave);

      span {
        margin: 0 4px;
      }

      i {
        width: 16px;
        height: 16px;
        border-radius: 5px;
      }
    }
  `,
})
export class MapaAnimoComponent {
  private readonly checkins = inject(CheckinService);

  readonly mesesAtras = MESES_ATRAS;
  readonly diasSemana = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

  /** 0 = mes actual, -1 = mes anterior… */
  readonly desplazamiento = signal(0);
  readonly registros = signal<Map<string, Checkin>>(new Map());
  readonly cargando = signal(false);
  readonly error = signal(false);
  readonly seleccion = signal<Celda | null>(null);

  /** Primer día del mes que se está viendo. */
  private readonly inicioMes = computed(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth() + this.desplazamiento(), 1);
  });

  readonly titulo = computed(() => {
    const t = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' }).format(this.inicioMes());
    return t.charAt(0).toUpperCase() + t.slice(1);
  });

  /** Espacios vacíos antes del día 1 (la semana empieza en lunes). */
  readonly huecos = computed(() => Array.from({ length: (this.inicioMes().getDay() + 6) % 7 }));

  readonly celdas = computed<Celda[]>(() => {
    const inicio = this.inicioMes();
    const hoy = fechaLocal();
    const total = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0).getDate();
    const mapa = this.registros();
    return Array.from({ length: total }, (_, i) => {
      const fecha = fechaLocal(new Date(inicio.getFullYear(), inicio.getMonth(), i + 1));
      return { fecha, numero: i + 1, animo: mapa.get(fecha)?.animo ?? null, futuro: fecha > hoy, hoy: fecha === hoy };
    });
  });

  readonly detalle = computed(() => {
    const c = this.seleccion();
    if (c) return this.descripcion(c, true);
    const dias = this.celdas().filter((x) => x.animo !== null).length;
    if (!dias) return 'Aún no hay check-ins este mes.';
    return `${dias} ${dias === 1 ? 'día registrado' : 'días registrados'}. Toca un día para ver el detalle.`;
  });

  constructor() {
    addIcons({ chevronBack, chevronForward });
    this.cargar();
  }

  mover(paso: number): void {
    const nuevo = Math.min(0, Math.max(-MESES_ATRAS, this.desplazamiento() + paso));
    if (nuevo === this.desplazamiento()) return;
    this.desplazamiento.set(nuevo);
    this.seleccion.set(null);
    this.cargar();
  }

  seleccionar(c: Celda): void {
    if (c.futuro) return;
    this.seleccion.set(this.seleccion()?.fecha === c.fecha ? null : c);
  }

  /** Recarga el mes visible (la página lo llama al volver a entrar). */
  cargar(): void {
    const inicio = this.inicioMes();
    const fin = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0);
    this.cargando.set(true);
    this.error.set(false);
    this.checkins.listar(fechaLocal(inicio), fechaLocal(fin)).subscribe({
      next: (lista) => {
        this.registros.set(new Map(lista.map((c) => [c.fecha, c])));
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
  }

  descripcion(c: Celda, conCosas = false): string {
    const fecha = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).format(
      new Date(this.inicioMes().getFullYear(), this.inicioMes().getMonth(), c.numero),
    );
    const dia = fecha.charAt(0).toUpperCase() + fecha.slice(1);
    if (c.futuro) return `${dia}: aún no llega`;
    const registro = this.registros().get(c.fecha);
    if (!registro) return `${dia}: sin check-in`;
    const etiqueta = ANIMOS.find((a) => a.valor === registro.animo)?.etiqueta ?? '';
    let texto = `${dia}: ${etiqueta}, ${registro.horas_sueno} h de sueño`;
    if (conCosas && registro.cosas_buenas.length) texto += ` · ✨ ${registro.cosas_buenas.join(', ')}`;
    return texto;
  }
}
