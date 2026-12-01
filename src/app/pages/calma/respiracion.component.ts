import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { IonButton, IonIcon, IonLabel, IonSegment, IonSegmentButton } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { pause, play, stop } from 'ionicons/icons';

import { CelebracionService } from '../../core/services/celebracion.service';
import { PupiComponent } from '../../shared/components/pupi.component';

interface Paso {
  nombre: 'Inhala' | 'Sostén' | 'Exhala';
  segundos: number;
  /** Tamaño del círculo al terminar el paso (0 = pequeño, 1 = grande). */
  hasta: number;
}

interface Tecnica {
  clave: string;
  nombre: string;
  descripcion: string;
  pasos: Paso[];
}

const TECNICAS: Tecnica[] = [
  {
    clave: '478',
    nombre: '4-7-8',
    descripcion: 'Relaja el cuerpo y ayuda a conciliar el sueño.',
    pasos: [
      { nombre: 'Inhala', segundos: 4, hasta: 1 },
      { nombre: 'Sostén', segundos: 7, hasta: 1 },
      { nombre: 'Exhala', segundos: 8, hasta: 0 },
    ],
  },
  {
    clave: 'caja',
    nombre: 'Caja',
    descripcion: 'Ayuda a concentrarte y a calmar los nervios antes de un examen.',
    pasos: [
      { nombre: 'Inhala', segundos: 4, hasta: 1 },
      { nombre: 'Sostén', segundos: 4, hasta: 1 },
      { nombre: 'Exhala', segundos: 4, hasta: 0 },
      { nombre: 'Sostén', segundos: 4, hasta: 0 },
    ],
  },
  {
    clave: 'calmante',
    nombre: '4-6',
    descripcion: 'Exhalar más largo que inhalar baja el estrés en pocos minutos.',
    pasos: [
      { nombre: 'Inhala', segundos: 4, hasta: 1 },
      { nombre: 'Exhala', segundos: 6, hasta: 0 },
    ],
  },
];

const OPCIONES_CICLOS = [3, 5, 10];

/** Respiración guiada: un círculo que crece al inhalar y se encoge al exhalar. */
@Component({
  selector: 'app-respiracion',
  templateUrl: './respiracion.component.html',
  styleUrls: ['./respiracion.component.scss'],
  imports: [IonSegment, IonSegmentButton, IonLabel, IonButton, IonIcon, PupiComponent],
})
export class RespiracionComponent implements OnDestroy {
  private readonly celebracion = inject(CelebracionService);

  readonly tecnicas = TECNICAS;
  readonly opcionesCiclos = OPCIONES_CICLOS;

  readonly tecnica = signal<Tecnica>(TECNICAS[0]);
  readonly totalCiclos = signal(5);
  readonly estado = signal<'listo' | 'corriendo' | 'pausado' | 'terminado'>('listo');

  readonly ciclo = signal(1);
  readonly indicePaso = signal(0);
  /** Milisegundos transcurridos dentro del paso actual. */
  readonly transcurrido = signal(0);

  readonly paso = computed(() => this.tecnica().pasos[this.indicePaso()]);
  readonly segundosRestantes = computed(() =>
    Math.max(1, Math.ceil(this.paso().segundos - this.transcurrido() / 1000)),
  );

  /** Escala del círculo (0.45 a 1) interpolada dentro del paso. */
  readonly escala = computed(() => {
    if (this.estado() === 'listo' || this.estado() === 'terminado') return 0.45;
    const pasos = this.tecnica().pasos;
    const i = this.indicePaso();
    const desde = pasos[(i - 1 + pasos.length) % pasos.length].hasta;
    const t = Math.min(1, this.transcurrido() / (this.paso().segundos * 1000));
    const suave = 0.5 - Math.cos(Math.PI * t) / 2; // entrada y salida suaves
    const valor = desde + (this.paso().hasta - desde) * suave;
    return 0.45 + valor * 0.55;
  });

  readonly duracionTotal = computed(() => {
    const seg = this.tecnica().pasos.reduce((s, p) => s + p.segundos, 0) * this.totalCiclos();
    return seg >= 60 ? `${Math.round(seg / 60)} min` : `${seg} s`;
  });

  private cuadro: number | null = null;
  private ultimo = 0;

  constructor() {
    addIcons({ play, pause, stop });
  }

  elegirTecnica(clave: unknown): void {
    const t = TECNICAS.find((x) => x.clave === clave);
    if (t) {
      this.detener();
      this.tecnica.set(t);
    }
  }

  elegirCiclos(valor: unknown): void {
    const n = Number(valor);
    if (OPCIONES_CICLOS.includes(n)) this.totalCiclos.set(n);
  }

  /**
   * "Necesito calmarme": respiración 4-6 (la que más rápido baja el estrés),
   * 6 ciclos (un minuto) y arranca de inmediato.
   */
  iniciarRapido(): void {
    this.detener();
    this.tecnica.set(TECNICAS.find((t) => t.clave === 'calmante')!);
    this.totalCiclos.set(6);
    this.iniciar();
  }

  iniciar(): void {
    if (this.estado() !== 'pausado') {
      this.ciclo.set(1);
      this.indicePaso.set(0);
      this.transcurrido.set(0);
    }
    this.estado.set('corriendo');
    this.ultimo = performance.now();
    this.cuadro = requestAnimationFrame((t) => this.animar(t));
  }

  pausar(): void {
    this.estado.set('pausado');
    this.cancelarCuadro();
  }

  detener(): void {
    this.estado.set('listo');
    this.cancelarCuadro();
  }

  ngOnDestroy(): void {
    this.cancelarCuadro();
  }

  private animar(ahora: number): void {
    if (this.estado() !== 'corriendo') return;

    // Máximo 100 ms por cuadro: si la app pasó a segundo plano, retoma donde se quedó
    this.transcurrido.update((t) => t + Math.min(100, ahora - this.ultimo));
    this.ultimo = ahora;

    if (this.transcurrido() >= this.paso().segundos * 1000) {
      const pasos = this.tecnica().pasos;
      const siguiente = this.indicePaso() + 1;
      if (siguiente < pasos.length) {
        this.indicePaso.set(siguiente);
      } else if (this.ciclo() < this.totalCiclos()) {
        this.ciclo.update((c) => c + 1);
        this.indicePaso.set(0);
      } else {
        this.estado.set('terminado');
        this.celebracion.celebrar('pequena');
        return;
      }
      this.transcurrido.set(0);
      navigator.vibrate?.(40);
    }

    this.cuadro = requestAnimationFrame((t) => this.animar(t));
  }

  private cancelarCuadro(): void {
    if (this.cuadro !== null) cancelAnimationFrame(this.cuadro);
    this.cuadro = null;
  }
}
