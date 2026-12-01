import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  IonButton,
  IonIcon,
  IonInput,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { pause, play, playSkipForward, refresh } from 'ionicons/icons';

import { AvisoService } from '../../core/services/aviso.service';
import { CelebracionService } from '../../core/services/celebracion.service';
import { EstudioService } from '../../core/services/estudio.service';
import { PlanEstudio } from '../../core/models/api.models';
import { PupiComponent } from '../../shared/components/pupi.component';
import {
  CONFIG_PREDETERMINADA,
  ConfigPomodoro,
  FasePomodoro,
  LIMITES_POMODORO,
  PomodoroService,
} from '../../core/services/pomodoro.service';
import { mensajeError } from '../../core/utils/formularios';
import { rango, requerido } from '../../core/validators/validadores';

const PRESETS: { clave: string; nombre: string; enfoque: number; descanso: number; descansoLargo: number }[] = [
  { clave: 'clasico', nombre: '25 / 5', enfoque: 25, descanso: 5, descansoLargo: 15 },
  { clave: 'largo', nombre: '50 / 10', enfoque: 50, descanso: 10, descansoLargo: 20 },
];

const PAUSAS_ACTIVAS = [
  'Levántate y estira los brazos hacia arriba durante 20 segundos.',
  'Toma un vaso de agua.',
  'Mira algo lejano por la ventana para descansar la vista.',
  'Gira lentamente los hombros hacia atrás 10 veces.',
  'Camina un poco, aunque sea dentro de tu cuarto.',
  'Haz tres respiraciones profundas.',
  'Aléjate de la pantalla: nada de redes sociales en este descanso.',
  'Estira el cuello inclinando la cabeza hacia cada lado.',
];

const NOMBRES_FASE: Record<FasePomodoro, string> = {
  enfoque: 'Enfoque',
  descanso: 'Descanso',
  descanso_largo: 'Descanso largo',
};

/** Número entero (para minutos). */
const entero = (c: { value: unknown }) =>
  c.value === null || c.value === '' || Number.isInteger(Number(c.value)) ? null : { entero: true };

@Component({
  selector: 'app-pomodoro',
  templateUrl: './pomodoro.component.html',
  styleUrls: ['./pomodoro.component.scss'],
  imports: [
    ReactiveFormsModule,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonButton,
    IonIcon,
    IonInput,
    IonSelect,
    IonSelectOption,
    PupiComponent,
  ],
})
export class PomodoroComponent implements OnInit {
  readonly pomodoro = inject(PomodoroService);
  private readonly aviso = inject(AvisoService);
  private readonly celebracion = inject(CelebracionService);

  readonly presets = PRESETS;
  readonly limites = LIMITES_POMODORO;
  readonly mensajeError = mensajeError;

  /** Circunferencia del anillo de progreso (radio 90). */
  readonly circunferencia = 2 * Math.PI * 90;
  readonly desfase = computed(() => this.circunferencia * (1 - this.pomodoro.progreso()));
  readonly nombreFase = computed(() => NOMBRES_FASE[this.pomodoro.fase()]);
  readonly enDescanso = computed(() => this.pomodoro.fase() !== 'enfoque');

  readonly pausaActiva = signal(PAUSAS_ACTIVAS[0]);
  readonly mostrarPersonalizado = signal(false);

  readonly presetActual = computed(() => {
    const c = this.pomodoro.config();
    return PRESETS.find((p) => p.enfoque === c.enfoque && p.descanso === c.descanso)?.clave ?? 'personalizado';
  });

  private readonly estudio = inject(EstudioService);

  /** Exámenes y exposiciones próximos con su plan de hoy. */
  readonly plan = signal<PlanEstudio[]>([]);
  readonly planElegido = computed(() => this.plan().find((p) => p.evento.id === this.pomodoro.eventoId()) ?? null);

  readonly form = inject(FormBuilder).nonNullable.group({
    enfoque: [CONFIG_PREDETERMINADA.enfoque, [requerido, entero, rango(5, 90)]],
    descanso: [CONFIG_PREDETERMINADA.descanso, [requerido, entero, rango(1, 30)]],
    descansoLargo: [CONFIG_PREDETERMINADA.descansoLargo, [requerido, entero, rango(5, 45)]],
  });

  constructor() {
    addIcons({ play, pause, refresh, playSkipForward });

    // Aviso cuando termina una fase + nueva sugerencia de pausa activa.
    // Se ignora la última fase terminada antes de abrir esta pantalla.
    const yaVisto = this.pomodoro.faseTerminada()?.n;
    effect(() => {
      const fin = this.pomodoro.faseTerminada();
      if (!fin || fin.n === yaVisto) return;
      if (fin.fase === 'enfoque') {
        this.pausaActiva.set(PAUSAS_ACTIVAS[Math.floor(Math.random() * PAUSAS_ACTIVAS.length)]);
        this.aviso.exito('¡Sesión de enfoque terminada! Toma un descanso.');
        this.celebracion.celebrar('pequena');
        setTimeout(() => this.cargarPlan(), 800); // el plan refleja la sesión registrada
      } else {
        this.aviso.exito('Descanso terminado. ¡A concentrarse!');
      }
    });
  }

  elegirPreset(clave: unknown): void {
    if (clave === 'personalizado') {
      const c = this.pomodoro.config();
      this.form.reset({ enfoque: c.enfoque, descanso: c.descanso, descansoLargo: c.descansoLargo });
      this.mostrarPersonalizado.set(true);
      return;
    }
    const p = PRESETS.find((x) => x.clave === clave);
    if (!p) return;
    this.mostrarPersonalizado.set(false);
    this.aplicar({ ...this.pomodoro.config(), enfoque: p.enfoque, descanso: p.descanso, descansoLargo: p.descansoLargo });
  }

  guardarPersonalizado(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.aplicar({
      ...this.pomodoro.config(),
      enfoque: Number(v.enfoque),
      descanso: Number(v.descanso),
      descansoLargo: Number(v.descansoLargo),
    });
    this.mostrarPersonalizado.set(false);
    this.aviso.exito('Tiempos actualizados.');
  }

  error(campo: 'enfoque' | 'descanso' | 'descansoLargo', etiqueta: string): string {
    const c = this.form.controls[campo];
    if (c.errors?.['entero']) return `El campo ${etiqueta} debe ser un número entero.`;
    return mensajeError(c, etiqueta);
  }

  ngOnInit(): void {
    this.cargarPlan();
  }

  cargarPlan(): void {
    this.estudio.plan().subscribe({
      next: (p) => {
        this.plan.set(p);
        // Si el evento elegido ya pasó o se completó, se quita
        if (this.pomodoro.eventoId() && !p.some((x) => x.evento.id === this.pomodoro.eventoId())) {
          this.pomodoro.elegirEvento(null);
        }
      },
      error: () => undefined, // sin conexión el temporizador sigue funcionando
    });
  }

  elegirEvento(valor: unknown): void {
    this.pomodoro.elegirEvento(typeof valor === 'number' ? valor : null);
  }

  private aplicar(config: ConfigPomodoro): void {
    this.pomodoro.cambiarConfig(config);
  }
}
