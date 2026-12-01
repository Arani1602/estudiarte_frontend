import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  AlertController,
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonSpinner,
  IonTextarea,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  arrowForward,
  cloudOfflineOutline,
  informationCircleOutline,
  refreshOutline,
  send,
  trashOutline,
} from 'ionicons/icons';
import { finalize, timer, zip } from 'rxjs';

import { AccionAsistente, MensajeAsistente } from '../../core/models/api.models';
import { AsistenteService } from '../../core/services/asistente.service';
import { AvisoService } from '../../core/services/aviso.service';
import { longitud, requerido } from '../../core/validators/validadores';
import { OlaComponent } from '../../shared/components/ola.component';
import { PupiComponent } from '../../shared/components/pupi.component';

const MAX_CARACTERES = 500;

@Component({
  selector: 'app-asistente',
  templateUrl: './asistente.page.html',
  styleUrls: ['./asistente.page.scss'],
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonFooter,
    IonTextarea,
    OlaComponent,
    PupiComponent,
    IonSpinner,
  ],
})
export class AsistentePage {
  private readonly servicio = inject(AsistenteService);
  private readonly aviso = inject(AvisoService);
  private readonly alerta = inject(AlertController);
  private readonly router = inject(Router);
  private readonly contenido = viewChild(IonContent);

  readonly maxCaracteres = MAX_CARACTERES;
  readonly mensajes = signal<MensajeAsistente[]>([]);
  readonly cargando = signal(true);
  readonly sinConexion = signal(false);
  readonly escribiendo = signal(false);

  readonly texto = new FormControl('', { nonNullable: true, validators: [requerido, longitud(1, MAX_CARACTERES)] });

  /** Solo el último mensaje del asistente muestra sus botones de acción. */
  readonly ultimoAsistenteId = computed(() => {
    const lista = this.mensajes();
    for (let i = lista.length - 1; i >= 0; i--) if (lista[i].rol === 'asistente') return lista[i].id;
    return null;
  });

  constructor() {
    addIcons({ send, trashOutline, cloudOfflineOutline, refreshOutline, arrowForward, informationCircleOutline });
  }

  ionViewWillEnter(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.servicio.conversacion().subscribe({
      next: (lista) => {
        this.mensajes.set(lista);
        this.sinConexion.set(false);
        this.cargando.set(false);
        this.bajar(false);
      },
      error: (err: HttpErrorResponse) => {
        this.sinConexion.set(err.status === 0);
        this.cargando.set(false);
        if (err.status !== 0) this.aviso.error('No pudimos cargar la conversación.');
      },
    });
  }

  enviarTexto(): void {
    const texto = this.texto.value.trim();
    if (this.texto.invalid || !texto || this.escribiendo()) return;
    this.texto.reset();
    this.enviar({ texto }, texto);
  }

  /** Enter envía; Shift+Enter hace salto de línea. */
  alPresionarTecla(ev: KeyboardEvent): void {
    if (ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      this.enviarTexto();
    }
  }

  usarAccion(a: AccionAsistente): void {
    if (a.tipo === 'enlace') {
      this.router.navigateByUrl(a.valor);
    } else if (!this.escribiendo()) {
      this.enviar({ opcion: a.valor }, a.texto);
    }
  }

  async borrar(): Promise<void> {
    const a = await this.alerta.create({
      header: 'Borrar conversación',
      message: 'Se eliminará todo tu historial con el asistente. Esta acción no se puede deshacer.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Borrar',
          role: 'destructive',
          handler: () => {
            this.servicio.borrarHistorial().subscribe({
              next: () => {
                this.aviso.exito('Conversación borrada.');
                this.cargar(); // el asistente vuelve a saludar
              },
              error: () => this.aviso.error('No se pudo borrar. Revisa tu conexión.'),
            });
          },
        },
      ],
    });
    await a.present();
  }

  private enviar(cuerpo: { texto: string } | { opcion: string }, textoVisible: string): void {
    // Se muestra de inmediato el mensaje del estudiante (id temporal negativo)
    const temporal: MensajeAsistente = {
      id: -Date.now(),
      rol: 'usuario',
      texto: textoVisible,
      acciones: [],
      creado_en: '',
    };
    this.mensajes.update((l) => [...l, temporal]);
    this.escribiendo.set(true);
    this.bajar();

    // Pequeña espera para que la respuesta se sienta natural
    zip(this.servicio.enviar(cuerpo), timer(600))
      .pipe(finalize(() => this.escribiendo.set(false)))
      .subscribe({
        next: ([nuevos]) => {
          this.mensajes.update((l) => [...l.filter((m) => m.id !== temporal.id), ...nuevos]);
          this.bajar();
        },
        error: (err: HttpErrorResponse) => {
          this.mensajes.update((l) => l.filter((m) => m.id !== temporal.id));
          if ('texto' in cuerpo) this.texto.setValue(cuerpo.texto); // no se pierde lo escrito
          if (err.status === 0) {
            this.aviso.error('El asistente necesita conexión a internet. Intenta de nuevo.');
          } else {
            this.aviso.error(err.error?.errores?.texto?.[0] ?? err.error?.mensaje ?? 'No se pudo enviar el mensaje.');
          }
        },
      });
  }

  private bajar(animado = true): void {
    setTimeout(() => this.contenido()?.scrollToBottom(animado ? 300 : 0), 50);
  }
}
