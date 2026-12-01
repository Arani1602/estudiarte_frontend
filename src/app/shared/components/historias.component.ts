import { Component, Input, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { IonButton, IonIcon, ModalController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { close } from 'ionicons/icons';

import { ANIMOS, Progreso } from '../../core/models/api.models';
import { CelebracionService } from '../../core/services/celebracion.service';
import { aFecha } from '../../core/utils/fechas';
import { EstadoPupi, EtapaPupi, PupiComponent, estadoPorAnimo } from './pupi.component';

interface Historia {
  fondo: 'menta' | 'durazno' | 'salvia' | 'marfil' | 'bosque';
  etiqueta: string;
  grande: string;
  texto: string;
  estado: EstadoPupi;
}

const DURACION_MS = 5000;

/** "Tu semana con Pupi": resumen semanal en tarjetas animadas, al estilo de las historias. */
@Component({
  selector: 'app-historias',
  imports: [IonButton, IonIcon, PupiComponent],
  template: `
    <div
      class="historias"
      [class]="'historias historias--' + actual().fondo"
      (pointerdown)="pausar(true)"
      (pointerup)="pausar(false)"
      (pointerleave)="pausar(false)"
    >
      <div class="barras" aria-hidden="true">
        @for (h of historias(); track $index) {
          <span class="barra">
            <span class="barra__relleno" [style.width.%]="relleno($index)"></span>
          </span>
        }
      </div>

      <ion-button class="cerrar" fill="clear" (click)="cerrar()" aria-label="Cerrar resumen">
        <ion-icon slot="icon-only" name="close"></ion-icon>
      </ion-button>

      @for (h of [actual()]; track indice()) {
        <section class="historia" aria-live="polite">
          <span class="historia__etiqueta">{{ h.etiqueta }}</span>
          <app-pupi [estado]="h.estado" [etapa]="etapa" [tamano]="140" />
          <strong class="historia__grande">{{ h.grande }}</strong>
          <p class="historia__texto">{{ h.texto }}</p>
        </section>
      }

      <!-- Zonas para tocar: izquierda regresa, derecha avanza -->
      <button class="zona zona--izq" (click)="anterior()" aria-label="Anterior"></button>
      <button class="zona zona--der" (click)="siguiente()" aria-label="Siguiente"></button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      height: 100%;
    }
    .historias {
      position: relative;
      height: 100%;
      display: flex;
      flex-direction: column;
      padding: calc(14px + var(--ion-safe-area-top, 0px)) 18px 32px;
      transition: background 0.4s ease;
      user-select: none;
      color: var(--ea-texto);
    }
    .historias--menta {
      background: var(--ea-menta);
    }
    .historias--durazno {
      background: var(--ea-durazno);
      color: var(--ea-durazno-texto);
    }
    .historias--salvia {
      background: var(--ea-salvia);
    }
    .historias--marfil {
      background: var(--ea-superficie);
    }
    .historias--bosque {
      background: #3f6650;
      color: #fbf7ee;
    }
    .barras {
      display: flex;
      gap: 4px;
    }
    .barra {
      flex: 1;
      height: 4px;
      border-radius: 4px;
      background: color-mix(in srgb, currentColor 25%, transparent);
      overflow: hidden;
    }
    .barra__relleno {
      display: block;
      height: 100%;
      background: currentColor;
    }
    .cerrar {
      position: absolute;
      top: calc(22px + var(--ion-safe-area-top, 0px));
      right: 6px;
      z-index: 3;
      --color: currentColor;
      color: inherit;
    }
    .historia {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      text-align: center;
      animation: entrar 0.45s ease-out;
    }
    .historia__etiqueta {
      font-size: 0.8rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      opacity: 0.8;
    }
    .historia__grande {
      font-size: 2.2rem;
      font-weight: 900;
      line-height: 1.1;
    }
    .historia__texto {
      max-width: 300px;
      margin: 0;
      font-size: 1.05rem;
      font-weight: 600;
    }
    .zona {
      position: absolute;
      top: 70px;
      bottom: 0;
      width: 35%;
      border: 0;
      background: transparent;
      z-index: 2;
    }
    .zona--izq {
      left: 0;
    }
    .zona--der {
      right: 0;
      width: 65%;
    }
    @keyframes entrar {
      from {
        opacity: 0;
        transform: translateY(16px) scale(0.97);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .historia {
        animation: none;
      }
    }
  `,
})
export class HistoriasComponent implements OnInit, OnDestroy {
  private readonly modal = inject(ModalController);
  private readonly celebracion = inject(CelebracionService);

  @Input() progreso!: Progreso;
  @Input() etapa: EtapaPupi = 'planta';

  readonly indice = signal(0);
  private readonly transcurrido = signal(0);
  private enPausa = false;
  private cuadro: number | null = null;
  private ultimo = 0;

  readonly historias = computed<Historia[]>(() => construirHistorias(this.progreso));
  readonly actual = computed(() => this.historias()[this.indice()]);

  constructor() {
    addIcons({ close });
  }

  ngOnInit(): void {
    this.ultimo = performance.now();
    this.cuadro = requestAnimationFrame((t) => this.avanzarTiempo(t));
  }

  ngOnDestroy(): void {
    if (this.cuadro !== null) cancelAnimationFrame(this.cuadro);
  }

  relleno(i: number): number {
    if (i < this.indice()) return 100;
    if (i > this.indice()) return 0;
    return Math.min(100, (this.transcurrido() / DURACION_MS) * 100);
  }

  pausar(valor: boolean): void {
    this.enPausa = valor;
  }

  siguiente(): void {
    if (this.indice() < this.historias().length - 1) {
      this.indice.update((i) => i + 1);
      this.transcurrido.set(0);
      if (this.indice() === this.historias().length - 1) this.celebracion.celebrar('pequena');
    } else {
      this.cerrar();
    }
  }

  anterior(): void {
    this.indice.update((i) => Math.max(0, i - 1));
    this.transcurrido.set(0);
  }

  cerrar(): void {
    this.modal.dismiss();
  }

  private avanzarTiempo(ahora: number): void {
    const delta = Math.min(100, ahora - this.ultimo);
    this.ultimo = ahora;
    if (!this.enPausa) {
      this.transcurrido.update((t) => t + delta);
      if (this.transcurrido() >= DURACION_MS) this.siguiente();
    }
    this.cuadro = requestAnimationFrame((t) => this.avanzarTiempo(t));
  }
}

/** Arma las tarjetas a partir de las estadísticas de la semana. */
function construirHistorias(p: Progreso): Historia[] {
  const h: Historia[] = [
    {
      fondo: 'menta',
      etiqueta: 'Tu semana con Pupi',
      grande: '¡Hola!',
      texto: 'Veamos juntos cómo te fue estos últimos 7 días.',
      estado: 'feliz',
    },
    {
      fondo: 'marfil',
      etiqueta: 'Check-ins',
      grande: `${p.total_checkins} de 7 días`,
      texto:
        p.total_checkins >= 5
          ? '¡Qué constancia! Pupi está muy orgulloso de ti.'
          : p.total_checkins > 0
            ? 'Cada check-in cuenta. ¡Vamos por más esta semana!'
            : 'Esta semana no hubo check-ins. ¡Pupi te extrañó!',
      estado: p.total_checkins >= 5 ? 'feliz' : 'contento',
    },
  ];

  if (p.promedio_animo !== null) {
    const etiqueta = ANIMOS.find((a) => a.valor === Math.round(p.promedio_animo!))?.etiqueta.toLowerCase();
    h.push({
      fondo: 'salvia',
      etiqueta: 'Tu ánimo',
      grande: `${p.promedio_animo} de 5`,
      texto: `En promedio te sentiste ${etiqueta}.`,
      estado: estadoPorAnimo(p.promedio_animo),
    });
  }

  const mejor = [...p.dias].filter((d) => d.animo !== null).sort((a, b) => (b.animo ?? 0) - (a.animo ?? 0))[0];
  if (mejor && (mejor.animo ?? 0) >= 4) {
    const dia = new Intl.DateTimeFormat('es-MX', { weekday: 'long' }).format(aFecha(mejor.fecha));
    h.push({
      fondo: 'durazno',
      etiqueta: 'Tu mejor día',
      grande: dia.charAt(0).toUpperCase() + dia.slice(1),
      texto: 'Ese día te sentiste genial. ¿Qué lo hizo especial?',
      estado: 'feliz',
    });
  }

  if (p.promedio_sueno !== null) {
    h.push({
      fondo: 'marfil',
      etiqueta: 'Tu descanso',
      grande: `${p.promedio_sueno} h`,
      texto:
        p.promedio_sueno >= 7
          ? 'Dormiste muy bien. ¡Tu cerebro te lo agradece!'
          : 'Dormiste poco. Esta semana intenta acercarte a 7 u 8 horas.',
      estado: p.promedio_sueno >= 7 ? 'tranquilo' : 'cansado',
    });
  }

  if (p.minutos_estudio > 0) {
    const horas = Math.floor(p.minutos_estudio / 60);
    const minutos = p.minutos_estudio % 60;
    h.push({
      fondo: 'salvia',
      etiqueta: 'Tu estudio',
      grande: horas ? `${horas} h ${minutos ? minutos + ' min' : ''}`.trim() : `${minutos} min`,
      texto:
        p.minutos_estudio >= 120
          ? '¡Cuánto enfoque! Y con pausas, que es lo más importante.'
          : 'Cada sesión con el temporizador suma. ¡Sigue así!',
      estado: 'feliz',
    });
  }

  h.push({
    fondo: 'menta',
    etiqueta: 'Pendientes',
    grande: `${p.pendientes_completados} ${p.pendientes_completados === 1 ? 'completado' : 'completados'}`,
    texto:
      p.pendientes_completados > 0
        ? '¡Un pendiente menos es un respiro más!'
        : 'Marca tus pendientes en la Agenda cuando los termines.',
    estado: p.pendientes_completados > 0 ? 'feliz' : 'contento',
  });

  h.push({
    fondo: 'bosque',
    etiqueta: 'Para la próxima semana',
    grande: '¡Tú puedes!',
    texto: p.hallazgos[0]?.texto ?? 'Sigue haciendo tu check-in diario para que Pupi siga creciendo.',
    estado: 'feliz',
  });

  return h;
}
