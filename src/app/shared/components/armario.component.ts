import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { lockClosed } from 'ionicons/icons';

import { Armario } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { AvisoService } from '../../core/services/aviso.service';
import { CelebracionService } from '../../core/services/celebracion.service';
import { PupiService } from '../../core/services/pupi.service';
import { AccesorioPupi, PupiComponent } from './pupi.component';

interface Opcion {
  clave: AccesorioPupi | null;
  nombre: string;
  requiere: number;
  desbloqueado: boolean;
}

/** El armario de Pupi: elige el accesorio que lleva puesto en toda la app. */
@Component({
  selector: 'app-armario',
  imports: [IonIcon, IonSpinner, PupiComponent],
  template: `
    <section class="armario">
      <h2>El armario de Pupi</h2>
      <p class="ayuda">Desbloquea accesorios con tus check-ins. Llevas {{ armario()?.total_checkins ?? 0 }}.</p>

      @if (cargando()) {
        <div class="cargando"><ion-spinner name="crescent"></ion-spinner></div>
      } @else if (armario()) {
        <div class="vista-previa">
          <app-pupi estado="feliz" [accesorio]="actual()" [tamano]="110" [interactivo]="true" />
        </div>

        <div class="opciones" role="radiogroup" aria-label="Accesorio de Pupi">
          @for (o of opciones(); track o.nombre) {
            <button
              type="button"
              role="radio"
              class="opcion"
              [class.opcion--activa]="actual() === o.clave"
              [class.opcion--bloqueada]="!o.desbloqueado"
              [attr.aria-checked]="actual() === o.clave"
              [disabled]="guardando()"
              (click)="elegir(o)"
            >
              <app-pupi estado="contento" etapa="semilla" [accesorio]="o.clave" [tamano]="42" [animado]="false" />
              <span>{{ o.nombre }}</span>
              @if (!o.desbloqueado) {
                <small><ion-icon name="lock-closed" aria-hidden="true"></ion-icon> {{ o.requiere }}</small>
              }
            </button>
          }
        </div>
      }
    </section>
  `,
  styles: `
    .armario {
      padding: 18px 16px;
      border-radius: var(--ea-radio);
      background: var(--ea-superficie);
    }
    h2 {
      margin: 0;
      font-size: 1.05rem;
    }
    .ayuda {
      margin: 4px 0 10px;
      font-size: 0.85rem;
      color: var(--ea-texto-suave);
    }
    .cargando {
      display: grid;
      place-items: center;
      padding: 24px;
    }
    .vista-previa {
      display: grid;
      place-items: center;
      padding: 30px 0 8px;
      margin-bottom: 12px;
      border-radius: var(--ea-radio-sm);
      background: var(--ea-menta);
    }
    .opciones {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 6px;
    }
    .opcion {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 8px 2px;
      border: 2px solid transparent;
      border-radius: 14px;
      background: var(--ea-superficie-2);
      color: var(--ea-texto);
      font-family: inherit;
      font-size: 0.65rem;
      font-weight: 700;
      line-height: 1.15;
      cursor: pointer;
    }
    .opcion--activa {
      border-color: var(--ea-bosque);
      background: var(--ea-menta);
    }
    .opcion--bloqueada app-pupi {
      filter: grayscale(1);
      opacity: 0.45;
    }
    .opcion small {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      color: var(--ea-texto-suave);
    }
    @media (max-width: 360px) {
      .opciones {
        gap: 4px;
      }
      .opcion {
        font-size: 0.58rem;
      }
    }
  `,
})
export class ArmarioComponent implements OnInit {
  private readonly servicio = inject(PupiService);
  private readonly auth = inject(AuthService);
  private readonly aviso = inject(AvisoService);
  private readonly celebracion = inject(CelebracionService);

  readonly armario = signal<Armario | null>(null);
  readonly cargando = signal(true);
  readonly guardando = signal(false);

  readonly actual = computed(() => (this.auth.usuario()?.pupi_accesorio as AccesorioPupi | null) ?? null);

  readonly opciones = computed<Opcion[]>(() => [
    { clave: null, nombre: 'Ninguno', requiere: 0, desbloqueado: true },
    ...(this.armario()?.accesorios ?? []).map((a) => ({
      clave: a.clave as AccesorioPupi,
      nombre: a.nombre,
      requiere: a.requiere,
      desbloqueado: a.desbloqueado,
    })),
  ]);

  constructor() {
    addIcons({ lockClosed });
  }

  ngOnInit(): void {
    this.servicio.armario().subscribe({
      next: (a) => {
        this.armario.set(a);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  elegir(o: Opcion): void {
    if (o.clave === this.actual()) return;
    if (!o.desbloqueado) {
      const faltan = o.requiere - (this.armario()?.total_checkins ?? 0);
      this.aviso.error(`Te ${faltan === 1 ? 'falta 1 check-in' : `faltan ${faltan} check-ins`} para desbloquear: ${o.nombre.toLowerCase()}.`);
      return;
    }

    this.guardando.set(true);
    this.servicio.elegir(o.clave).subscribe({
      next: () => {
        this.guardando.set(false);
        if (o.clave) {
          this.celebracion.celebrar('pequena');
          this.aviso.exito(`¡A Pupi le encanta su ${o.nombre.toLowerCase()}!`);
        }
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.aviso.error(err.error?.errores?.accesorio?.[0] ?? 'No se pudo cambiar el accesorio.');
      },
    });
  }
}
