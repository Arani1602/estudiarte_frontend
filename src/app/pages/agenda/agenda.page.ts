import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal } from '@angular/core';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  bookmarkOutline,
  documentAttachOutline,
  easelOutline,
  refreshOutline,
  schoolOutline,
} from 'ionicons/icons';

import { DIFICULTADES, Evento, TIPOS_EVENTO } from '../../core/models/api.models';
import { AvisoService } from '../../core/services/aviso.service';
import { CelebracionService } from '../../core/services/celebracion.service';
import { fechaLocal } from '../../core/services/checkin.service';
import { ColaService } from '../../core/services/cola.service';
import { EventoService } from '../../core/services/evento.service';
import { diasHasta, etiquetaDia } from '../../core/utils/fechas';
import { OlaComponent } from '../../shared/components/ola.component';
import { PupiComponent } from '../../shared/components/pupi.component';
import { EventoFormComponent } from './evento-form.component';

interface Grupo {
  titulo: string;
  vencido: boolean;
  eventos: Evento[];
}

@Component({
  selector: 'app-agenda',
  templateUrl: './agenda.page.html',
  styleUrls: ['./agenda.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonList,
    IonListHeader,
    IonItem,
    IonCheckbox,
    IonIcon,
    IonFab,
    IonFabButton,
    IonSpinner,
    OlaComponent,
    PupiComponent,
  ],
})
export class AgendaPage {
  private readonly servicio = inject(EventoService);
  private readonly modal = inject(ModalController);
  private readonly alerta = inject(AlertController);
  private readonly aviso = inject(AvisoService);
  private readonly celebracion = inject(CelebracionService);

  readonly eventos = signal<Evento[]>([]);
  readonly cargando = signal(true);
  readonly errorCarga = signal(false);
  readonly vista = signal<'pendientes' | 'completados'>('pendientes');

  /** Pendientes agrupados por día; los vencidos van primero. */
  readonly grupos = computed<Grupo[]>(() => {
    const hoy = fechaLocal();
    const lista = this.eventos().filter((e) => (this.vista() === 'pendientes' ? !e.completado : e.completado));

    if (this.vista() === 'completados') {
      const ordenados = [...lista].sort((a, b) => b.fecha.localeCompare(a.fecha));
      return ordenados.length ? [{ titulo: 'Completados', vencido: false, eventos: ordenados }] : [];
    }

    const grupos: Grupo[] = [];
    const vencidos = lista.filter((e) => e.fecha < hoy);
    if (vencidos.length) grupos.push({ titulo: 'Vencidos', vencido: true, eventos: vencidos });

    for (const e of lista.filter((x) => x.fecha >= hoy)) {
      const titulo = etiquetaDia(e.fecha);
      const ultimo = grupos[grupos.length - 1];
      if (ultimo && ultimo.titulo === titulo) ultimo.eventos.push(e);
      else grupos.push({ titulo, vencido: false, eventos: [e] });
    }
    return grupos;
  });

  readonly totalPendientes = computed(() => this.eventos().filter((e) => !e.completado).length);

  constructor() {
    addIcons({ add, schoolOutline, documentAttachOutline, easelOutline, bookmarkOutline, refreshOutline });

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

  cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(false);
    this.servicio.listar().subscribe({
      next: (lista) => {
        this.eventos.set(lista);
        this.cargando.set(false);
      },
      error: () => {
        this.errorCarga.set(true);
        this.cargando.set(false);
      },
    });
  }

  cambiarVista(valor: unknown): void {
    this.vista.set(valor === 'completados' ? 'completados' : 'pendientes');
  }

  async abrirFormulario(evento: Evento | null = null): Promise<void> {
    const m = await this.modal.create({ component: EventoFormComponent, componentProps: { evento } });
    await m.present();

    const { data, role } = await m.onWillDismiss<Evento>();
    if (role === 'guardado' && data) {
      this.reemplazar(data);
      if (data.pendiente) void this.aviso.sinConexion('Sin conexión: se guardó en tu teléfono y se enviará al volver el internet.');
      else this.aviso.exito(evento ? 'Pendiente actualizado.' : 'Pendiente agregado a tu agenda.');
    } else if (role === 'eliminar' && data) {
      this.confirmarEliminar(data);
    }
  }

  alternarCompletado(evento: Evento, ev: Event): void {
    ev.stopPropagation();
    const completado = !evento.completado;
    // Actualización optimista: se refleja de inmediato y se revierte si falla
    this.reemplazar({ ...evento, completado });
    this.servicio.marcarCompletado(evento, completado).subscribe({
      next: (e) => {
        this.reemplazar(e);
        if (e.pendiente) void this.aviso.sinConexion('Sin conexión: se guardó en tu teléfono y se enviará al volver el internet.');
        if (completado) {
          if (!e.pendiente) this.aviso.exito('¡Bien hecho! Un pendiente menos.');
          this.celebracion.celebrar('pequena');
        }
      },
      error: (err: HttpErrorResponse) => {
        this.reemplazar(evento);
        this.aviso.error(err.status === 0 ? 'Sin conexión. Intenta de nuevo.' : 'No se pudo actualizar.');
      },
    });
  }

  private async confirmarEliminar(evento: Evento): Promise<void> {
    const a = await this.alerta.create({
      header: 'Eliminar pendiente',
      message: `¿Eliminar "${evento.titulo}" de tu agenda?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: () => {
            this.servicio.eliminar(evento.id).subscribe({
              next: () => {
                this.eventos.update((l) => l.filter((e) => e.id !== evento.id));
                this.aviso.exito('Pendiente eliminado.');
              },
              error: () => this.aviso.error('No se pudo eliminar. Intenta de nuevo.'),
            });
          },
        },
      ],
    });
    await a.present();
  }

  private reemplazar(evento: Evento): void {
    this.eventos.update((lista) => {
      const existe = lista.some((e) => e.id === evento.id);
      const nueva = existe ? lista.map((e) => (e.id === evento.id ? evento : e)) : [...lista, evento];
      return nueva.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora ?? '99').localeCompare(b.hora ?? '99'));
    });
  }

  // ---------------------------------------------------------------
  //  Presentación
  // ---------------------------------------------------------------

  tipo(e: Evento) {
    return TIPOS_EVENTO.find((t) => t.valor === e.tipo)!;
  }

  dificultad(e: Evento): string {
    return DIFICULTADES.find((d) => d.valor === e.dificultad)?.etiqueta ?? '';
  }

  faltan(e: Evento): string {
    const d = diasHasta(e.fecha);
    if (d < 0) return `Venció hace ${-d} ${d === -1 ? 'día' : 'días'}`;
    if (d === 0) return 'Es hoy';
    if (d === 1) return 'Es mañana';
    return `Faltan ${d} días`;
  }
}
