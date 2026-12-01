import { Component, computed, effect, inject, signal } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonRefresher, IonRefresherContent } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircleOutline,
  calendarOutline,
  chatbubblesOutline,
  chevronForward,
  cloudOfflineOutline,
  flame,
  leaf,
  leafOutline,
  playCircle,
  statsChartOutline,
  timeOutline,
} from 'ionicons/icons';

import { ANIMOS, ResumenInicio } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { CheckinService, fechaLocal } from '../../core/services/checkin.service';
import { ColaService } from '../../core/services/cola.service';
import { LogrosService } from '../../core/services/logros.service';
import { ProgresoService } from '../../core/services/progreso.service';
import { aFecha, etiquetaDia } from '../../core/utils/fechas';
import { CampanaComponent } from '../../shared/components/campana.component';
import { HistoriasComponent } from '../../shared/components/historias.component';
import { OlaComponent } from '../../shared/components/ola.component';
import { PupiComponent, estadoPorAnimo, etapaPorRacha } from '../../shared/components/pupi.component';

/** Días de racha en que Pupi cambia de etapa. */
const ETAPAS = [
  { dias: 3, nombre: 'brote' },
  { dias: 7, nombre: 'planta' },
  { dias: 14, nombre: 'graduado' },
];

@Component({
  selector: 'app-inicio',
  templateUrl: './inicio.page.html',
  styleUrls: ['./inicio.page.scss'],
  imports: [RouterLink, IonContent, IonButton, IonIcon, IonRefresher, IonRefresherContent, OlaComponent, PupiComponent, CampanaComponent],
})
export class InicioPage {
  private readonly auth = inject(AuthService);
  private readonly checkins = inject(CheckinService);
  private readonly progreso = inject(ProgresoService);
  private readonly logros = inject(LogrosService);
  private readonly modal = inject(ModalController);

  readonly usuario = this.auth.usuario;
  readonly resumen = signal<ResumenInicio | null>(null);
  readonly sinConexion = signal(false);

  readonly primerNombre = computed(() => this.usuario()?.nombre.split(' ')[0] ?? '');
  readonly inicial = computed(() => this.primerNombre().charAt(0).toUpperCase());

  readonly saludo = computed(() => {
    const hora = new Date().getHours();
    if (hora < 12) return 'Buenos días';
    if (hora < 19) return 'Buenas tardes';
    return 'Buenas noches';
  });

  readonly animoHoy = computed(() => {
    const c = this.resumen()?.checkin_hoy;
    return c ? ANIMOS.find((a) => a.valor === c.animo) : undefined;
  });

  /** Hora actual (se actualiza al entrar a la pantalla). */
  readonly ahora = signal(new Date());

  /**
   * Hora de dormir: desde 30 min antes de la meta del estudiante (o desde las 22:00 si no tiene)
   * hasta las 6:00. En ese rango Pupi usa gorrito y aparece el recordatorio.
   */
  readonly horaDeDormir = computed(() => mensajeDeDormir(this.ahora(), this.usuario()?.hora_dormir ?? null));

  /** Plan de estudio de hoy (solo lo que tiene sesiones pendientes o hechas hoy). */
  readonly planHoy = computed(() => (this.resumen()?.plan_estudio ?? []).filter((p) => p.hoy_objetivo > 0).slice(0, 3));

  readonly racha = computed(() => this.resumen()?.racha ?? 0);
  readonly estadoPupi = computed(() => estadoPorAnimo(this.resumen()?.checkin_hoy?.animo));
  readonly etapaPupi = computed(() => etapaPorRacha(this.racha()));

  /** "Faltan 2 días para que Pupi sea brote". */
  readonly siguienteEtapa = computed(() => {
    const r = this.racha();
    const sig = ETAPAS.find((e) => r < e.dias);
    if (!sig) return '¡Pupi ya se graduó! Sigue cuidándote.';
    const faltan = sig.dias - r;
    const nombre = sig.nombre === 'graduado' ? 'se gradúe' : `sea ${sig.nombre}`;
    return `${faltan === 1 ? 'Falta 1 día' : `Faltan ${faltan} días`} para que Pupi ${nombre}.`;
  });

  /** Tira de la semana: últimos 7 días. */
  readonly semana = computed(() => {
    const hoy = fechaLocal();
    const dias = this.resumen()?.ultimos_dias ?? [];
    return dias.map((d) => {
      const f = aFecha(d.fecha);
      return {
        fecha: d.fecha,
        dia: new Intl.DateTimeFormat('es-MX', { weekday: 'short' }).format(f).replace('.', '').slice(0, 2),
        numero: f.getDate(),
        hecho: d.animo !== null,
        hoy: d.fecha === hoy,
      };
    });
  });

  readonly accesos = [
    { ruta: '/tabs/asistente', icono: 'chatbubbles-outline', titulo: 'Platica con Pupi', texto: 'Consejos para tu día', tono: 'menta' },
    { ruta: '/tabs/calma', icono: 'leaf-outline', titulo: 'Rincón de calma', texto: 'Respira o enfócate', tono: 'durazno' },
    { ruta: '/agenda', icono: 'calendar-outline', titulo: 'Agenda', texto: 'Exámenes y entregas', tono: 'salvia' },
    { ruta: '/tabs/progreso', icono: 'stats-chart-outline', titulo: 'Mi progreso', texto: 'Cómo has estado', tono: 'marfil' },
  ];

  constructor() {
    addIcons({
      chatbubblesOutline,
      leaf,
      leafOutline,
      timeOutline,
      statsChartOutline,
      calendarOutline,
      chevronForward,
      flame,
      playCircle,
      alertCircleOutline,
      cloudOfflineOutline,
    });

    // Al terminar de enviar lo guardado sin conexión, se recarga con los datos reales
    const cola = inject(ColaService);
    let vistas = cola.sincronizaciones();
    effect(() => {
      if (cola.sincronizaciones() !== vistas) {
        vistas = cola.sincronizaciones();
        this.cargar();
      }
    });
  }

  ionViewWillEnter(): void {
    this.cargar();
  }

  rango(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i);
  }

  cuando(fecha: string): string {
    return etiquetaDia(fecha);
  }

  /** Abre el resumen semanal tipo historias. */
  abrirResumen(): void {
    this.progreso.obtener('semana').subscribe({
      next: async (p) => {
        const m = await this.modal.create({
          component: HistoriasComponent,
          componentProps: { progreso: p, etapa: this.etapaPupi() },
          cssClass: 'modal-historias',
        });
        await m.present();
      },
    });
  }

  cargar(evento?: CustomEvent): void {
    this.checkins.resumenInicio().subscribe({
      next: (r) => {
        this.resumen.set(r);
        this.sinConexion.set(false);
        this.ahora.set(new Date());
        void this.logros.verificar(r);
        (evento?.target as HTMLIonRefresherElement | undefined)?.complete();
      },
      error: () => {
        this.sinConexion.set(true);
        (evento?.target as HTMLIonRefresherElement | undefined)?.complete();
      },
    });
  }
}

/** Minutos desde la medianoche de "HH:MM". */
function minutosDe(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Mensaje de "hora de dormir" si la hora actual está entre 30 minutos antes de la meta
 * (o las 22:00 si no hay meta) y las 6:00 de la mañana; si no, null.
 */
function mensajeDeDormir(ahora: Date, meta: string | null): { mensaje: string } | null {
  const actual = ahora.getHours() * 60 + ahora.getMinutes();
  const objetivo = meta ? minutosDe(meta) : 22 * 60;
  const inicio = (objetivo - 30 + 24 * 60) % (24 * 60); // media hora antes
  const SEIS_AM = 6 * 60;
  // Una "hora de dormir" de día (6:00 a 18:00) no activa el recordatorio nocturno
  if (meta && objetivo >= SEIS_AM && objetivo < 18 * 60) return null;

  // La ventana puede cruzar la medianoche (p. ej. de 23:30 a 6:00, o de 00:00 a 6:00)
  const enVentana = inicio >= SEIS_AM ? actual >= inicio || actual < SEIS_AM : actual >= inicio && actual < SEIS_AM;
  if (!enVentana) return null;

  if (!meta) return { mensaje: 'Ya es tarde.' };
  const faltan = (objetivo - actual + 24 * 60) % (24 * 60);
  if (faltan > 0 && faltan <= 30) return { mensaje: `En ${faltan} min es tu hora de dormir (${meta}).` };
  return { mensaje: `Ya es tu hora de dormir (${meta}).` };
}
