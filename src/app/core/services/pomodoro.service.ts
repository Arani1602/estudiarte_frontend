import { Injectable, computed, inject, signal } from '@angular/core';

import { EstudioService } from './estudio.service';
import { RecordatoriosService } from './recordatorios.service';

export type FasePomodoro = 'enfoque' | 'descanso' | 'descanso_largo';
export type EstadoPomodoro = 'detenido' | 'corriendo' | 'pausado';

export interface ConfigPomodoro {
  enfoque: number; // minutos
  descanso: number;
  descansoLargo: number;
  ciclosParaLargo: number;
}

/** Límites que también valida el formulario de configuración. */
export const LIMITES_POMODORO = {
  enfoque: { min: 5, max: 90 },
  descanso: { min: 1, max: 30 },
  descansoLargo: { min: 5, max: 45 },
};

export const CONFIG_PREDETERMINADA: ConfigPomodoro = {
  enfoque: 25,
  descanso: 5,
  descansoLargo: 15,
  ciclosParaLargo: 4,
};

const CLAVE = 'estudiarte.pomodoro';

interface Guardado {
  config: ConfigPomodoro;
  fase: FasePomodoro;
  estado: EstadoPomodoro;
  finEn: number | null; // marca de tiempo cuando termina la fase (si está corriendo)
  restanteMs: number; // tiempo restante si está pausado
  duracionFaseMs?: number; // duración de la fase en curso
  eventoId?: number | null;
  ciclos: number; // sesiones de enfoque completadas hoy
  dia: string;
}

/**
 * Temporizador de estudio (técnica Pomodoro).
 * Vive en un servicio para que siga corriendo al cambiar de pestaña,
 * y guarda su estado para sobrevivir a una recarga de la página.
 * El tiempo se calcula con marcas de tiempo (no contando ticks), así que no se desfasa.
 */
@Injectable({ providedIn: 'root' })
export class PomodoroService {
  readonly config = signal<ConfigPomodoro>(CONFIG_PREDETERMINADA);
  readonly fase = signal<FasePomodoro>('enfoque');
  readonly estado = signal<EstadoPomodoro>('detenido');
  readonly ciclos = signal(0);
  /** Se emite cada vez que termina una fase (la página muestra el aviso). */
  readonly faseTerminada = signal<{ fase: FasePomodoro; n: number } | null>(null);
  /** Examen o exposición para el que se estudia (opcional; alimenta el plan de estudio). */
  readonly eventoId = signal<number | null>(null);

  private readonly estudio = inject(EstudioService);
  private readonly recordatorios = inject(RecordatoriosService);

  private finEn: number | null = null;
  /** Tiempo restante cuando el reloj no corre (señal: la pantalla se actualiza al cambiarla). */
  private readonly restanteMs = signal(this.duracionMs('enfoque'));
  /**
   * Duración de la fase en curso, fijada al empezarla. Así, si se cambian los tiempos
   * a mitad de una fase, el anillo sigue siendo coherente con el reloj.
   */
  private readonly duracionFase = signal(this.duracionMs('enfoque'));
  private readonly ahora = signal(Date.now());
  private intervalo: ReturnType<typeof setInterval> | null = null;
  private audio: AudioContext | null = null;

  readonly restante = computed(() => {
    this.ahora(); // se recalcula en cada tick
    if (this.estado() === 'corriendo' && this.finEn) return Math.max(0, this.finEn - this.ahora());
    return this.restanteMs();
  });

  readonly progreso = computed(() => {
    const total = this.duracionFase();
    return total ? Math.min(1, Math.max(0, 1 - this.restante() / total)) : 0;
  });

  readonly texto = computed(() => {
    const s = Math.ceil(this.restante() / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  });

  constructor() {
    this.restaurar();
  }

  iniciar(): void {
    this.prepararAudio();
    this.finEn = Date.now() + this.restanteMs();
    this.estado.set('corriendo');
    this.arrancarReloj();
    this.guardar();
    void this.recordatorios.programarPomodoro(this.finEn, this.fase());
  }

  pausar(): void {
    if (this.estado() !== 'corriendo' || !this.finEn) return;
    this.restanteMs.set(Math.max(0, this.finEn - Date.now()));
    this.finEn = null;
    this.estado.set('pausado');
    this.detenerReloj();
    this.guardar();
    void this.recordatorios.cancelarPomodoro();
  }

  /** Vuelve al inicio de una sesión de enfoque. */
  reiniciar(): void {
    this.detenerReloj();
    this.fase.set('enfoque');
    this.estado.set('detenido');
    this.finEn = null;
    this.iniciarFase('enfoque');
    this.guardar();
    void this.recordatorios.cancelarPomodoro();
  }

  /** Salta a la siguiente fase sin esperar. */
  saltar(): void {
    this.avanzar(false);
  }

  /**
   * Cambia los tiempos. Si el reloj está detenido se aplican de inmediato;
   * si está corriendo o en pausa, a partir de la siguiente fase.
   */
  cambiarConfig(config: ConfigPomodoro): void {
    this.config.set(config);
    if (this.estado() === 'detenido') this.iniciarFase(this.fase());
    this.guardar();
  }

  // ---------------------------------------------------------------

  private avanzar(notificar: boolean): void {
    const actual = this.fase();
    let siguiente: FasePomodoro;
    if (actual === 'enfoque') {
      this.ciclos.update((c) => c + 1);
      // Sesión de enfoque completa: se registra (si se saltó, no cuenta)
      if (notificar) this.registrarSesion();
      siguiente = this.ciclos() % this.config().ciclosParaLargo === 0 ? 'descanso_largo' : 'descanso';
    } else {
      siguiente = 'enfoque';
    }

    this.iniciarFase(siguiente);

    if (notificar) {
      this.faseTerminada.set({ fase: actual, n: Date.now() });
      this.avisar();
    }

    // Continúa automáticamente con la siguiente fase si estaba corriendo
    if (this.estado() === 'corriendo') {
      this.finEn = Date.now() + this.restanteMs();
      void this.recordatorios.programarPomodoro(this.finEn, this.fase());
    } else {
      void this.recordatorios.cancelarPomodoro();
    }
    this.guardar();
  }

  elegirEvento(id: number | null): void {
    this.eventoId.set(id);
    this.guardar();
  }

  /** Guarda en el servidor los minutos de la sesión que terminó (sin conexión, se pierde en silencio). */
  private registrarSesion(): void {
    const minutos = Math.max(1, Math.min(180, Math.round(this.duracionFase() / 60_000)));
    this.estudio.registrar(minutos, this.eventoId()).subscribe({ error: () => undefined });
  }

  /** Prepara una fase completa con la duración configurada en este momento. */
  private iniciarFase(fase: FasePomodoro): void {
    const duracion = this.duracionMs(fase);
    this.fase.set(fase);
    this.duracionFase.set(duracion);
    this.restanteMs.set(duracion);
  }

  private arrancarReloj(): void {
    this.detenerReloj();
    this.intervalo = setInterval(() => {
      this.ahora.set(Date.now());
      if (this.estado() === 'corriendo' && this.finEn && Date.now() >= this.finEn) {
        this.avanzar(true);
      }
    }, 250);
  }

  private detenerReloj(): void {
    if (this.intervalo) clearInterval(this.intervalo);
    this.intervalo = null;
    this.ahora.set(Date.now());
  }

  private duracionMs(fase: FasePomodoro): number {
    const c = this.config();
    const min = fase === 'enfoque' ? c.enfoque : fase === 'descanso' ? c.descanso : c.descansoLargo;
    return min * 60_000;
  }

  /** Sonido breve + vibración al terminar una fase. */
  private avisar(): void {
    navigator.vibrate?.([200, 100, 200]);
    if (!this.audio) return;
    const osc = this.audio.createOscillator();
    const vol = this.audio.createGain();
    osc.frequency.value = 660;
    vol.gain.setValueAtTime(0.15, this.audio.currentTime);
    vol.gain.exponentialRampToValueAtTime(0.001, this.audio.currentTime + 0.8);
    osc.connect(vol).connect(this.audio.destination);
    osc.start();
    osc.stop(this.audio.currentTime + 0.8);
  }

  /** Los navegadores solo permiten audio después de una interacción del usuario. */
  private prepararAudio(): void {
    try {
      this.audio ??= new AudioContext();
      void this.audio.resume();
    } catch {
      this.audio = null;
    }
  }

  private guardar(): void {
    const datos: Guardado = {
      config: this.config(),
      fase: this.fase(),
      estado: this.estado(),
      finEn: this.finEn,
      restanteMs: this.restanteMs(),
      duracionFaseMs: this.duracionFase(),
      eventoId: this.eventoId(),
      ciclos: this.ciclos(),
      dia: new Date().toDateString(),
    };
    try {
      localStorage.setItem(CLAVE, JSON.stringify(datos));
    } catch {
      /* almacenamiento no disponible: el temporizador sigue funcionando en memoria */
    }
  }

  private restaurar(): void {
    let g: Guardado | null = null;
    try {
      g = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    } catch {
      g = null;
    }
    if (!g) return;

    this.config.set({ ...CONFIG_PREDETERMINADA, ...g.config });
    this.fase.set(g.fase);
    this.eventoId.set(g.eventoId ?? null);
    this.ciclos.set(g.dia === new Date().toDateString() ? g.ciclos : 0);

    if (g.estado === 'corriendo' && g.finEn && g.finEn > Date.now()) {
      this.finEn = g.finEn;
      this.restanteMs.set(g.finEn - Date.now());
      this.duracionFase.set(Math.max(g.duracionFaseMs ?? this.duracionMs(g.fase), this.restanteMs()));
      this.estado.set('corriendo');
      this.arrancarReloj();
    } else if (g.estado === 'pausado') {
      this.restanteMs.set(g.restanteMs);
      this.duracionFase.set(Math.max(g.duracionFaseMs ?? this.duracionMs(g.fase), g.restanteMs));
      this.estado.set('pausado');
    } else {
      // Detenido, o la fase terminó mientras la app estaba cerrada
      this.estado.set('detenido');
      this.iniciarFase(g.fase);
    }
  }
}
