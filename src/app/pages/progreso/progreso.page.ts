import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonLabel,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  bedOutline,
  bulbOutline,
  calendarOutline,
  checkmarkDoneOutline,
  happyOutline,
  playCircle,
  refreshOutline,
  timeOutline,
} from 'ionicons/icons';

import { ANIMOS, Periodo, Progreso } from '../../core/models/api.models';
import { ProgresoService } from '../../core/services/progreso.service';
import { etiquetaCorta } from '../../core/utils/fechas';
import { HistoriasComponent } from '../../shared/components/historias.component';
import { OlaComponent } from '../../shared/components/ola.component';
import { PupiComponent } from '../../shared/components/pupi.component';
import { MapaAnimoComponent } from './mapa-animo.component';

interface Barra {
  fecha: string;
  etiqueta: string; // eje X (puede ir vacía para no saturar)
  animo: number | null;
  horas: number | null;
  alto: number; // 0 a 100 (%)
}

@Component({
  selector: 'app-progreso',
  templateUrl: './progreso.page.html',
  styleUrls: ['./progreso.page.scss'],
  imports: [
    RouterLink,
    OlaComponent,
    PupiComponent,
    MapaAnimoComponent,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonIcon,
    IonButton,
    IonSpinner,
    IonRefresher,
    IonRefresherContent,
  ],
})
export class ProgresoPage {
  private readonly servicio = inject(ProgresoService);
  private readonly modal = inject(ModalController);

  readonly periodo = signal<Periodo>('semana');
  readonly datos = signal<Progreso | null>(null);
  readonly cargando = signal(true);
  readonly errorCarga = signal(false);
  /** Día seleccionado en la gráfica (detalle al tocar una barra). */
  readonly seleccion = signal<Barra | null>(null);
  private readonly mapa = viewChild(MapaAnimoComponent);

  readonly barras = computed<Barra[]>(() => {
    const d = this.datos();
    if (!d) return [];
    const esMes = d.periodo === 'mes';
    return d.dias.map((dia, i) => ({
      fecha: dia.fecha,
      // En el mes solo se etiqueta un día de cada cinco y el último
      etiqueta: !esMes ? etiquetaCorta(dia.fecha) : i % 5 === 0 || i === d.dias.length - 1 ? etiquetaCorta(dia.fecha, false) : '',
      animo: dia.animo,
      horas: dia.horas_sueno,
      alto: dia.animo ? (dia.animo / 5) * 100 : 0,
    }));
  });

  /** Máximo de apariciones entre los factores (para escalar sus barras). */
  readonly maxFactor = computed(() => Math.max(1, ...(this.datos()?.factores.map((f) => f.veces) ?? [1])));

  constructor() {
    addIcons({ timeOutline, checkmarkDoneOutline, happyOutline, bedOutline, calendarOutline, bulbOutline, refreshOutline, playCircle });
  }

  ionViewWillEnter(): void {
    this.cargar();
    this.mapa()?.cargar();
  }

  cambiarPeriodo(valor: unknown): void {
    this.periodo.set(valor === 'mes' ? 'mes' : 'semana');
    this.seleccion.set(null);
    this.cargar();
  }

  cargar(evento?: CustomEvent): void {
    this.cargando.set(!this.datos());
    this.errorCarga.set(false);
    this.servicio.obtener(this.periodo()).subscribe({
      next: (d) => {
        this.datos.set(d);
        this.cargando.set(false);
        (evento?.target as HTMLIonRefresherElement | undefined)?.complete();
      },
      error: () => {
        this.errorCarga.set(true);
        this.cargando.set(false);
        (evento?.target as HTMLIonRefresherElement | undefined)?.complete();
      },
    });
  }

  async abrirHistoria(p: Progreso): Promise<void> {
    const m = await this.modal.create({ component: HistoriasComponent, componentProps: { progreso: p }, cssClass: 'modal-historias' });
    await m.present();
  }

  seleccionar(b: Barra): void {
    this.seleccion.set(this.seleccion()?.fecha === b.fecha ? null : b);
  }

  // ---------------------------------------------------------------
  //  Presentación
  // ---------------------------------------------------------------

  animo(valor: number | null) {
    if (valor === null) return undefined;
    return ANIMOS.find((a) => a.valor === Math.round(valor));
  }

  descripcionBarra(b: Barra): string {
    const dia = etiquetaCorta(b.fecha);
    if (b.animo === null) return `${dia}: sin check-in`;
    return `${dia}: ${this.animo(b.animo)?.etiqueta} (${b.animo} de 5), ${b.horas} h de sueño`;
  }

  porcentaje(valor: number | null, maximo: number): number {
    return valor === null ? 0 : Math.round((valor / maximo) * 100);
  }

  iconoHallazgo(tipo: string): string {
    return (
      { sueno: 'bed-outline', carga: 'calendar-outline', positivo: 'happy-outline', estudio: 'time-outline' }[tipo] ??
      'bulb-outline'
    );
  }

  /** "1 h 25 min" o "40 min". */
  tiempo(minutos: number): string {
    const h = Math.floor(minutos / 60);
    const m = minutos % 60;
    if (!h) return `${m} min`;
    return m ? `${h} h ${m} min` : `${h} h`;
  }
}
