import { HttpErrorResponse } from '@angular/common/http';
import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, ValidatorFn } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonLabel,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import { DIFICULTADES, DatosEvento, Evento, TIPOS_EVENTO, TipoEvento } from '../../core/models/api.models';
import { AvisoService } from '../../core/services/aviso.service';
import { fechaLocal } from '../../core/services/checkin.service';
import { EventoService } from '../../core/services/evento.service';
import { sumarDias } from '../../core/utils/fechas';
import { aplicarErroresApi, mensajeError, valoresLimpios } from '../../core/utils/formularios';
import { longitud, rango, requerido } from '../../core/validators/validadores';

/**
 * Fecha entre hoy y un año después. Si el evento ya existía,
 * se permite conservar su fecha original aunque ya haya pasado.
 */
function fechaValida(fechaOriginal: string | null): ValidatorFn {
  return (c) => {
    const v: string = c.value ?? '';
    if (!v) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return { fechaInvalida: true };
    const hoy = fechaLocal();
    if (v < hoy && v !== fechaOriginal) return { fechaPasada: true };
    if (v > sumarDias(hoy, 365)) return { fechaLejana: true };
    return null;
  };
}

@Component({
  selector: 'app-evento-form',
  templateUrl: './evento-form.component.html',
  styles: `
    form {
      display: flex;
      flex-direction: column;
      gap: 14px;
      max-width: 520px;
      margin: 0 auto;
    }
    .fila {
      display: flex;
      gap: 12px;
    }
    .fila > * {
      flex: 1;
      min-width: 0;
    }
    h3 {
      margin: 4px 0 6px;
      font-size: 0.9rem;
      color: var(--ion-color-medium);
    }
    ion-note {
      display: block;
      margin-top: 4px;
      font-size: 0.8rem;
    }
    @media (max-width: 360px) {
      .fila {
        flex-direction: column;
      }
    }
  `,
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonContent,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonNote,
    IonSpinner,
  ],
})
export class EventoFormComponent implements OnInit {
  private readonly modal = inject(ModalController);
  private readonly servicio = inject(EventoService);
  private readonly aviso = inject(AvisoService);
  private readonly fb = inject(FormBuilder).nonNullable;

  /** Evento a editar; si no se recibe, el formulario crea uno nuevo. */
  @Input() evento: Evento | null = null;

  readonly tipos = TIPOS_EVENTO;
  readonly dificultades = DIFICULTADES;
  readonly hoy = fechaLocal();
  readonly maxFecha = sumarDias(this.hoy, 365);
  readonly guardando = signal(false);

  form = this.crearFormulario(null);

  ngOnInit(): void {
    const e = this.evento;
    if (e) {
      this.form = this.crearFormulario(e.fecha);
      this.form.reset({
        titulo: e.titulo,
        tipo: e.tipo,
        materia: e.materia,
        fecha: e.fecha,
        hora: e.hora ?? '',
        dificultad: e.dificultad,
      });
    }
  }

  private crearFormulario(fechaOriginal: string | null) {
    return this.fb.group({
      titulo: ['', [requerido, longitud(3, 100)]],
      tipo: ['examen' as TipoEvento, [requerido]],
      materia: ['', [requerido, longitud(2, 80)]],
      fecha: ['', [requerido, fechaValida(fechaOriginal)]],
      hora: [''],
      dificultad: [2, [requerido, rango(1, 3)]],
    });
  }

  error(campo: keyof typeof this.form.controls, etiqueta: string): string {
    const c = this.form.controls[campo];
    if (c.errors?.['fechaPasada']) return 'La fecha no puede estar en el pasado.';
    if (c.errors?.['fechaLejana']) return 'La fecha no puede ser mayor a un año.';
    if (c.errors?.['fechaInvalida']) return 'Escribe una fecha válida.';
    return mensajeError(c, etiqueta);
  }

  cerrar(): void {
    this.modal.dismiss(null, 'cancel');
  }

  eliminar(): void {
    this.modal.dismiss(this.evento, 'eliminar');
  }

  guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const valores = valoresLimpios<DatosEvento & { hora: string }>(this.form);
    const datos: DatosEvento = { ...valores, hora: valores.hora || null, dificultad: Number(valores.dificultad) };
    const e = this.evento;
    const peticion = e ? this.servicio.actualizar(e.id, datos) : this.servicio.crear(datos);

    this.guardando.set(true);
    peticion.subscribe({
      next: (evento) => {
        this.guardando.set(false);
        this.modal.dismiss(evento, 'guardado');
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.aviso.error(aplicarErroresApi(this.form, err));
      },
    });
  }
}
