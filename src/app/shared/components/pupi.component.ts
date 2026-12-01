import { Component, OnDestroy, computed, inject, input, signal } from '@angular/core';

import { AuthService } from '../../core/services/auth.service';

export type EstadoPupi = 'feliz' | 'contento' | 'tranquilo' | 'cansado' | 'triste';
export type EtapaPupi = 'semilla' | 'brote' | 'planta' | 'graduado';

/** Accesorios del armario (se desbloquean) y de contexto (noche, estudio). */
export type AccesorioPupi = 'bufanda' | 'gorro' | 'audifonos' | 'corona' | 'gorro-noche' | 'libro';

/** Ánimo del check-in (1 a 5) → expresión de Pupi. */
export function estadoPorAnimo(animo: number | null | undefined): EstadoPupi {
  switch (Math.round(animo ?? 4)) {
    case 1:
      return 'triste';
    case 2:
      return 'cansado';
    case 3:
      return 'tranquilo';
    case 5:
      return 'feliz';
    default:
      return 'contento';
  }
}

/** Días seguidos de check-in → etapa de crecimiento. */
export function etapaPorRacha(racha: number): EtapaPupi {
  if (racha >= 14) return 'graduado';
  if (racha >= 7) return 'planta';
  if (racha >= 3) return 'brote';
  return 'semilla';
}

/** Accesorios que van en la cabeza (no se combinan con el birrete). */
const EN_LA_CABEZA: AccesorioPupi[] = ['gorro', 'corona', 'gorro-noche'];

const FRASES = {
  manana: ['¡Buenos días! ☀️', '¿Ya desayunaste?', 'Hoy va a ser un buen día', '¡Vamos con todo!'],
  tarde: ['¿Ya tomaste agua hoy? 💧', 'Recuerda hacer pausas', '¡Vas muy bien!', '¿Repasamos juntos?'],
  noche: ['Ya es tarde… ¿descansamos? 🌙', 'Dormir bien también es estudiar', 'Mañana seguimos 💤'],
  siempre: [
    '¡Me haces cosquillas! 😆',
    'Tú puedes con este semestre',
    '¡Estoy creciendo gracias a ti! 🌱',
    'Un paso a la vez',
    '¡Hola! Soy Pupi',
    'Respira profundo conmigo',
  ],
};

/**
 * Pupi, la mascota de EstudiArte: una semillita cuyas hojas parecen un libro abierto.
 * Cambia de expresión según el ánimo, crece con la racha, usa accesorios
 * y, si es interactivo, brinca y habla al tocarlo.
 */
@Component({
  selector: 'app-pupi',
  template: `
    <span
      class="pupi"
      [class.pupi--interactivo]="interactivo()"
      [class.pupi--brinco]="brincando()"
      [attr.role]="interactivo() ? 'button' : null"
      [attr.tabindex]="interactivo() ? 0 : null"
      [attr.aria-label]="interactivo() ? 'Tocar a Pupi' : null"
      (click)="tocar()"
      (keydown.enter)="tocar()"
    >
      @if (frase(); as f) {
        <span class="globo" role="status">{{ f }}</span>
      }
      <svg
        viewBox="0 0 120 130"
        [attr.width]="tamano()"
        [attr.height]="tamano() * 1.08"
        [class.animado]="animado()"
        role="img"
        [attr.aria-label]="descripcion()"
      >
        <g class="cuerpo-completo">
          <!-- Hojas en forma de libro abierto -->
          @if (etapa() !== 'semilla') {
            <g class="hojas" [class.caidas]="caidas()">
              <path d="M60 50 L60 34" class="tallo" />
              <g class="hoja hoja--izq">
                <path d="M60 34 C48 16 26 16 18 30 C30 40 48 42 60 34 Z" class="hoja__forma" />
                <path d="M58 33 C46 26 34 26 25 30" class="hoja__linea" />
                <path d="M56 36 C46 32 36 32 28 34" class="hoja__linea" />
              </g>
              @if (etapa() !== 'brote') {
                <g class="hoja hoja--der">
                  <path d="M60 34 C72 16 94 16 102 30 C90 40 72 42 60 34 Z" class="hoja__forma hoja__forma--clara" />
                  <path d="M62 33 C74 26 86 26 95 30" class="hoja__linea" />
                  <path d="M64 36 C74 32 84 32 92 34" class="hoja__linea" />
                </g>
              }
            </g>
          } @else {
            <path d="M60 50 C58 44 60 40 64 38" class="tallo" />
          }

          <!-- Cuerpo -->
          <ellipse cx="60" cy="86" rx="38" ry="36" class="cuerpo" />

          <!-- Birrete (etapa final, si no lleva otra cosa en la cabeza) -->
          @if (etapa() === 'graduado' && !cabezaOcupada()) {
            <g class="birrete">
              <path d="M60 40 L88 50 L60 60 L32 50 Z" />
              <path d="M44 55 L44 63 C52 68 68 68 76 63 L76 55 L60 61 Z" />
              <path d="M88 50 L88 64" class="birrete__cordon" />
              <circle cx="88" cy="66" r="2.5" class="birrete__borla" />
            </g>
          }

          <!-- Mejillas -->
          @if (estado() !== 'triste') {
            <ellipse cx="36" cy="96" rx="6" ry="4" class="mejilla" />
            <ellipse cx="84" cy="96" rx="6" ry="4" class="mejilla" />
          }

          <!-- Ojos -->
          <g class="ojos">
            @switch (estado()) {
              @case ('tranquilo') {
                <path d="M40 84 Q46 89 52 84" class="trazo" />
                <path d="M68 84 Q74 89 80 84" class="trazo" />
              }
              @case ('cansado') {
                <path d="M40 85 L52 85" class="trazo" />
                <path d="M68 85 L80 85" class="trazo" />
              }
              @default {
                <g class="parpadeo">
                  <circle cx="46" cy="84" r="5" class="ojo" />
                  <circle cx="74" cy="84" r="5" class="ojo" />
                  <circle cx="47.8" cy="82.2" r="1.6" class="brillo" />
                  <circle cx="75.8" cy="82.2" r="1.6" class="brillo" />
                </g>
              }
            }
            @if (estado() === 'triste') {
              <path d="M39 77 Q45 76 50 72" class="trazo trazo--fino" />
              <path d="M81 77 Q75 76 70 72" class="trazo trazo--fino" />
            }
          </g>

          <!-- Boca -->
          @switch (estado()) {
            @case ('feliz') {
              <path d="M50 95 Q60 108 70 95 Z" class="boca-abierta" />
            }
            @case ('contento') {
              <path d="M51 96 Q60 104 69 96" class="trazo" />
            }
            @case ('tranquilo') {
              <path d="M54 97 Q60 101 66 97" class="trazo" />
            }
            @case ('cansado') {
              <ellipse cx="60" cy="99" rx="4" ry="3" class="boca-abierta" />
            }
            @case ('triste') {
              <path d="M52 102 Q60 95 68 102" class="trazo" />
            }
          }

          <!-- Accesorios -->
          @switch (accesorioFinal()) {
            @case ('bufanda') {
              <g class="acc">
                <path d="M25 104 Q60 120 95 104 L95 113 Q60 129 25 113 Z" fill="#e07a5f" />
                <path d="M30 108 Q60 121 90 108" stroke="#f4c9a8" stroke-width="2" fill="none" stroke-dasharray="4 4" />
                <path d="M78 114 L86 130 L75 130 L70 116 Z" fill="#c96a52" />
              </g>
            }
            @case ('gorro') {
              <g class="acc">
                <path d="M28 70 Q28 44 60 42 Q92 44 92 70 Z" fill="#8fb8de" />
                <rect x="25" y="64" width="70" height="11" rx="5.5" fill="#6a9ac4" />
                <circle cx="60" cy="40" r="7" fill="#fbf7ee" stroke="#6a9ac4" stroke-width="2" />
              </g>
            }
            @case ('audifonos') {
              <g class="acc">
                <path d="M24 86 Q22 46 60 44 Q98 46 96 86" stroke="#2e3b33" stroke-width="5" fill="none" stroke-linecap="round" />
                <rect x="15" y="76" width="14" height="22" rx="6" fill="#e3a857" stroke="#2e3b33" stroke-width="2.5" />
                <rect x="91" y="76" width="14" height="22" rx="6" fill="#e3a857" stroke="#2e3b33" stroke-width="2.5" />
              </g>
            }
            @case ('corona') {
              <g class="acc">
                <path d="M30 62 Q60 46 90 62" stroke="#6e9b74" stroke-width="3" fill="none" />
                @for (f of florecitas; track f.x) {
                  <circle [attr.cx]="f.x" [attr.cy]="f.y" r="5.5" [attr.fill]="f.color" />
                  <circle [attr.cx]="f.x" [attr.cy]="f.y" r="2" fill="#e3a857" />
                }
              </g>
            }
            @case ('gorro-noche') {
              <g class="acc">
                <path d="M30 66 Q36 34 74 32 Q98 34 102 52 Q88 44 86 62 Z" fill="#8e9ed6" />
                <path d="M28 62 Q60 54 88 62 L88 70 Q60 62 28 70 Z" fill="#fbf7ee" />
                <circle cx="103" cy="54" r="6" fill="#fbf7ee" />
                <text x="96" y="22" class="zzz">z</text>
                <text x="106" y="12" class="zzz zzz--chica">z</text>
              </g>
            }
            @case ('libro') {
              <g class="acc" transform="translate(60 114)">
                <path d="M-22 -9 L0 -4 L22 -9 L22 7 L0 12 L-22 7 Z" fill="#f4c9a8" stroke="#3f6650" stroke-width="2.2" stroke-linejoin="round" />
                <path d="M0 -4 L0 12" stroke="#3f6650" stroke-width="2.2" />
                <path d="M-17 -3 L-5 -1 M-17 2 L-5 4 M5 -1 L17 -3 M5 4 L17 2" stroke="#3f6650" stroke-width="1.2" opacity="0.6" />
              </g>
            }
          }
        </g>
      </svg>
    </span>
  `,
  styles: `
    :host {
      display: inline-block;
      line-height: 0;
    }
    .pupi {
      position: relative;
      display: inline-block;
      -webkit-tap-highlight-color: transparent;
    }
    .pupi--interactivo {
      cursor: pointer;
    }
    .pupi--brinco svg {
      animation: brinco 0.6s cubic-bezier(0.3, 1.6, 0.5, 1);
    }
    .globo {
      position: absolute;
      bottom: calc(100% + 6px);
      left: 50%;
      z-index: 5;
      transform: translateX(-50%);
      width: max-content;
      max-width: 180px;
      padding: 8px 12px;
      border-radius: 14px;
      background: var(--ea-superficie-2, #fffdf8);
      color: var(--ea-texto, #2e3b33);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
      font-size: 0.8rem;
      font-weight: 700;
      line-height: 1.3;
      text-align: center;
      animation: aparecer-globo 0.25s ease-out;
    }
    .globo::after {
      content: '';
      position: absolute;
      top: 100%;
      left: 50%;
      margin-left: -6px;
      border: 6px solid transparent;
      border-top-color: var(--ea-superficie-2, #fffdf8);
    }
    .tallo {
      stroke: #5a8a62;
      stroke-width: 3;
      stroke-linecap: round;
      fill: none;
    }
    .hoja__forma {
      fill: #6e9b74;
      stroke: #3f6650;
      stroke-width: 2;
      stroke-linejoin: round;
    }
    .hoja__forma--clara {
      fill: #a9c99d;
    }
    .hoja__linea {
      stroke: #fbf7ee;
      stroke-width: 1.4;
      fill: none;
      stroke-linecap: round;
      opacity: 0.75;
    }
    .hojas {
      transform-origin: 60px 40px;
      transition: transform 0.4s ease;
    }
    .hoja {
      transform-origin: 60px 34px;
      transition: transform 0.4s ease;
    }
    .caidas .hoja--izq {
      transform: rotate(-28deg);
    }
    .caidas .hoja--der {
      transform: rotate(28deg);
    }
    .cuerpo {
      fill: #fff6e4;
      stroke: #3f6650;
      stroke-width: 3;
    }
    .mejilla {
      fill: #f4c9a8;
    }
    .ojo,
    .boca-abierta {
      fill: #2e3b33;
    }
    .brillo {
      fill: #ffffff;
    }
    .trazo {
      stroke: #2e3b33;
      stroke-width: 3.2;
      stroke-linecap: round;
      fill: none;
    }
    .trazo--fino {
      stroke-width: 2.4;
    }
    .birrete path {
      fill: #2e3b33;
    }
    .birrete__cordon {
      stroke: #e3a857;
      stroke-width: 2;
      fill: none !important;
    }
    .birrete__borla {
      fill: #e3a857;
    }
    .zzz {
      font: 800 14px var(--ion-font-family, sans-serif);
      fill: #8e9ed6;
    }
    .zzz--chica {
      font-size: 10px;
    }
    .animado .zzz {
      animation: flotar-z 2.4s ease-in-out infinite;
    }

    /* Animación: flota suavemente y parpadea */
    .animado .cuerpo-completo {
      animation: flotar 3.2s ease-in-out infinite;
    }
    .animado .parpadeo {
      transform-origin: 60px 84px;
      animation: parpadear 4.5s infinite;
    }
    .animado .hojas:not(.caidas) .hoja--izq {
      animation: mecer-izq 3.2s ease-in-out infinite;
    }
    .animado .hojas:not(.caidas) .hoja--der {
      animation: mecer-der 3.2s ease-in-out infinite;
    }
    @keyframes flotar {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-3px);
      }
    }
    @keyframes parpadear {
      0%,
      94%,
      100% {
        transform: scaleY(1);
      }
      97% {
        transform: scaleY(0.1);
      }
    }
    @keyframes mecer-izq {
      0%,
      100% {
        transform: rotate(0);
      }
      50% {
        transform: rotate(-5deg);
      }
    }
    @keyframes mecer-der {
      0%,
      100% {
        transform: rotate(0);
      }
      50% {
        transform: rotate(5deg);
      }
    }
    @keyframes brinco {
      0% {
        transform: translateY(0) scale(1, 1);
      }
      30% {
        transform: translateY(-14px) scale(0.94, 1.06);
      }
      60% {
        transform: translateY(0) scale(1.06, 0.94);
      }
      100% {
        transform: translateY(0) scale(1, 1);
      }
    }
    @keyframes aparecer-globo {
      from {
        opacity: 0;
        transform: translate(-50%, 6px);
      }
    }
    @keyframes flotar-z {
      0%,
      100% {
        transform: translateY(0);
        opacity: 1;
      }
      50% {
        transform: translateY(-4px);
        opacity: 0.5;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .animado *,
      .pupi--brinco svg {
        animation: none !important;
      }
    }
  `,
})
export class PupiComponent implements OnDestroy {
  private readonly auth = inject(AuthService);

  readonly estado = input<EstadoPupi>('contento');
  readonly etapa = input<EtapaPupi>('planta');
  readonly tamano = input(96);
  readonly animado = input(true);
  /** Si es true, al tocarlo brinca y dice una frase. */
  readonly interactivo = input(false);
  /**
   * 'usuario' (por defecto) usa el accesorio elegido en el armario;
   * también se puede forzar uno de contexto ('gorro-noche', 'libro') o ninguno (null).
   */
  readonly accesorio = input<AccesorioPupi | 'usuario' | null>('usuario');

  readonly brincando = signal(false);
  readonly frase = signal<string | null>(null);

  readonly florecitas = [
    { x: 36, y: 58, color: '#f4c9a8' },
    { x: 48, y: 52, color: '#f2a7b8' },
    { x: 60, y: 50, color: '#fbf7ee' },
    { x: 72, y: 52, color: '#f2a7b8' },
    { x: 84, y: 58, color: '#f4c9a8' },
  ];

  readonly accesorioFinal = computed<AccesorioPupi | null>(() => {
    const a = this.accesorio();
    if (a === 'usuario') return (this.auth.usuario()?.pupi_accesorio as AccesorioPupi | null | undefined) ?? null;
    return a;
  });

  readonly cabezaOcupada = computed(() => EN_LA_CABEZA.includes(this.accesorioFinal() as AccesorioPupi));

  /** Las hojas se caen cuando Pupi está cansado o triste. */
  readonly caidas = computed(() => this.estado() === 'cansado' || this.estado() === 'triste');

  readonly descripcion = computed(() => `Pupi, la mascota de EstudiArte, se ve ${this.estado()}`);

  private temporizadores: ReturnType<typeof setTimeout>[] = [];

  tocar(): void {
    if (!this.interactivo()) return;
    this.limpiar();
    this.brincando.set(false);
    // Reinicia la animación aunque se toque varias veces seguidas
    requestAnimationFrame(() => this.brincando.set(true));
    this.frase.set(this.fraseAlAzar());
    navigator.vibrate?.(15);
    this.temporizadores.push(
      setTimeout(() => this.brincando.set(false), 650),
      setTimeout(() => this.frase.set(null), 2600),
    );
  }

  ngOnDestroy(): void {
    this.limpiar();
  }

  private fraseAlAzar(): string {
    const hora = new Date().getHours();
    const momento = hora >= 22 || hora < 6 ? FRASES.noche : hora < 12 ? FRASES.manana : FRASES.tarde;
    const opciones = [...momento, ...FRASES.siempre].filter((f) => f !== this.frase());
    return opciones[Math.floor(Math.random() * opciones.length)];
  }

  private limpiar(): void {
    this.temporizadores.forEach(clearTimeout);
    this.temporizadores = [];
  }
}
