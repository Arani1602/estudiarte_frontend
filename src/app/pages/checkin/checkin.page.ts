import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonNote,
  IonRange,
  IonSpinner,
  IonInput,
  IonTextarea,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { createOutline, refreshOutline } from 'ionicons/icons';
import { forkJoin } from 'rxjs';

import { ANIMOS, Checkin, DatosCheckin, Factor } from '../../core/models/api.models';
import { AvisoService } from '../../core/services/aviso.service';
import { CelebracionService } from '../../core/services/celebracion.service';
import { CheckinService } from '../../core/services/checkin.service';
import { LogrosService } from '../../core/services/logros.service';
import { RecordatoriosService } from '../../core/services/recordatorios.service';
import { aplicarErroresApi, mensajeError } from '../../core/utils/formularios';
import { registrarIconosFactores } from '../../core/utils/iconos';
import { cantidad, longitud, mediaHora, rango, requerido } from '../../core/validators/validadores';
import { OlaComponent } from '../../shared/components/ola.component';
import { EstadoPupi, PupiComponent, estadoPorAnimo } from '../../shared/components/pupi.component';

const MAX_FACTORES = 5;

@Component({
  selector: 'app-checkin',
  templateUrl: './checkin.page.html',
  styleUrls: ['./checkin.page.scss'],
  imports: [
    ReactiveFormsModule,
    IonContent,
    OlaComponent,
    PupiComponent,
    IonButton,
    IonIcon,
    IonRange,
    IonInput,
    IonTextarea,
    IonNote,
    IonSpinner,
  ],
})
export class CheckinPage {
  private readonly servicio = inject(CheckinService);
  private readonly aviso = inject(AvisoService);
  private readonly celebracion = inject(CelebracionService);
  private readonly logros = inject(LogrosService);
  private readonly recordatorios = inject(RecordatoriosService);

  readonly animos = ANIMOS;
  readonly ejemplosCosas = ['Ej. Entendí un tema difícil', 'Ej. Comí con mis amigos', 'Ej. Dormí bien'];
  readonly maxFactores = MAX_FACTORES;
  readonly mensajeError = mensajeError;

  readonly cargando = signal(true);
  readonly errorCarga = signal(false);
  readonly guardando = signal(false);
  readonly editando = signal(false);
  readonly factores = signal<Factor[]>([]);
  readonly checkinHoy = signal<Checkin | null>(null);

  /** Muestra el formulario si aún no hay check-in hoy o si se está editando. */
  readonly mostrarFormulario = computed(() => !this.checkinHoy() || this.editando());

  readonly form = inject(FormBuilder).group({
    animo: [null as number | null, [requerido, rango(1, 5)]],
    factores: [[] as string[], [cantidad(1, MAX_FACTORES)]],
    horas_sueno: [7, [requerido, rango(0, 24), mediaHora]],
    nota: ['', [longitud(0, 500)]],
    // "3 cosas buenas de hoy" (opcionales)
    cosa1: ['', [longitud(0, 120)]],
    cosa2: ['', [longitud(0, 120)]],
    cosa3: ['', [longitud(0, 120)]],
  });

  constructor() {
    registrarIconosFactores();
    addIcons({ createOutline, refreshOutline });
  }

  ionViewWillEnter(): void {
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(false);
    forkJoin({ factores: this.servicio.factores(), hoy: this.servicio.hoy() }).subscribe({
      next: ({ factores, hoy }) => {
        this.factores.set(factores);
        this.checkinHoy.set(hoy);
        this.editando.set(false);
        this.cargando.set(false);
      },
      error: () => {
        this.errorCarga.set(true);
        this.cargando.set(false);
      },
    });
  }

  // ---------------------------------------------------------------
  //  Interacción del formulario
  // ---------------------------------------------------------------

  elegirAnimo(valor: number): void {
    const c = this.form.controls.animo;
    c.setValue(valor);
    c.markAsTouched();
  }

  estaSeleccionado(clave: string): boolean {
    return (this.form.controls.factores.value ?? []).includes(clave);
  }

  alternarFactor(clave: string): void {
    const c = this.form.controls.factores;
    const actuales = c.value ?? [];
    if (actuales.includes(clave)) {
      c.setValue(actuales.filter((f) => f !== clave));
    } else if (actuales.length < MAX_FACTORES) {
      c.setValue([...actuales, clave]);
    }
    c.markAsTouched();
  }

  limiteAlcanzado(): boolean {
    return (this.form.controls.factores.value ?? []).length >= MAX_FACTORES;
  }

  formatoHoras = (valor: number): string => `${valor} h`;

  editar(): void {
    const c = this.checkinHoy();
    if (!c) return;
    const [cosa1 = '', cosa2 = '', cosa3 = ''] = c.cosas_buenas ?? [];
    this.form.reset({ animo: c.animo, factores: [...c.factores], horas_sueno: c.horas_sueno, nota: c.nota ?? '', cosa1, cosa2, cosa3 });
    this.editando.set(true);
  }

  cancelarEdicion(): void {
    this.editando.set(false);
    this.form.reset({ animo: null, factores: [], horas_sueno: 7, nota: '', cosa1: '', cosa2: '', cosa3: '' });
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.aviso.error('Revisa los datos de tu check-in.');
      return;
    }

    const v = this.form.getRawValue();
    const datos: DatosCheckin = {
      animo: v.animo!,
      factores: v.factores ?? [],
      horas_sueno: Number(v.horas_sueno),
      nota: v.nota?.trim() || null,
      cosas_buenas: [v.cosa1, v.cosa2, v.cosa3].map((c) => (c ?? '').trim()).filter((c) => c !== ''),
    };

    const existente = this.checkinHoy();
    const peticion = existente ? this.servicio.actualizar(existente.id, datos) : this.servicio.crear(datos);

    this.guardando.set(true);
    peticion.subscribe({
      next: (checkin) => {
        this.guardando.set(false);
        this.checkinHoy.set(checkin);
        this.editando.set(false);
        void this.recordatorios.programar(true);
        this.form.reset({ animo: null, factores: [], horas_sueno: 7, nota: '', cosa1: '', cosa2: '', cosa3: '' });
        if (checkin.pendiente) {
          void this.aviso.sinConexion('Sin conexión: tu check-in se guardó en tu teléfono y se enviará solo.');
        } else {
          this.aviso.exito(existente ? 'Check-in actualizado.' : '¡Listo! Tu check-in de hoy quedó registrado.');
        }
        if (!existente) {
          this.celebracion.celebrar('pequena');
          // ¿Pupi creció o se desbloqueó un accesorio?
          if (!checkin.pendiente) {
            this.servicio.resumenInicio().subscribe({ next: (r) => void this.logros.verificar(r), error: () => undefined });
          }
        }
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.aviso.error(aplicarErroresApi(this.form, err));
      },
    });
  }

  // ---------------------------------------------------------------
  //  Presentación
  // ---------------------------------------------------------------

  /** Expresión de Pupi para un valor de ánimo. */
  pupi(valor: number | null | undefined): EstadoPupi {
    return estadoPorAnimo(valor);
  }

  animo(valor: number) {
    return ANIMOS.find((a) => a.valor === valor);
  }

  nombreFactor(clave: string): string {
    return this.servicio.factor(clave)?.nombre ?? clave;
  }

  iconoFactor(clave: string): string {
    return this.servicio.factor(clave)?.icono ?? 'ellipse-outline';
  }
}
