import { Component, Input, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, ModalController } from '@ionic/angular';

import { CelebracionService } from '../../core/services/celebracion.service';
import { AccesorioPupi, EtapaPupi, PupiComponent } from './pupi.component';

export type Logro =
  | { tipo: 'etapa'; etapa: EtapaPupi; racha: number }
  | { tipo: 'accesorio'; accesorio: AccesorioPupi; nombre: string; etapa: EtapaPupi };

const TEXTOS_ETAPA: Record<EtapaPupi, { titulo: string; texto: string }> = {
  semilla: { titulo: '¡Hola, semillita!', texto: 'Todo empieza con un primer paso.' },
  brote: { titulo: '¡Pupi brotó!', texto: 'Tu constancia está dando frutos. Ahora Pupi es un brote.' },
  planta: { titulo: '¡Pupi creció!', texto: 'Una semana cuidándote. Pupi ya es una planta con sus hojas de libro.' },
  graduado: { titulo: '¡Pupi se graduó!', texto: 'Dos semanas seguidas. Eres un ejemplo de constancia.' },
};

/** Pantalla de celebración: Pupi cambia de etapa o estrena un accesorio. */
@Component({
  selector: 'app-crecimiento',
  imports: [IonButton, PupiComponent],
  template: `
    <div class="celebracion">
      <div class="escenario">
        <span class="destello" aria-hidden="true"></span>
        <app-pupi
          class="pupi"
          [class.pupi--aparece]="visible()"
          estado="feliz"
          [etapa]="logro.etapa"
          [accesorio]="logro.tipo === 'accesorio' ? logro.accesorio : 'usuario'"
          [tamano]="150"
        />
      </div>

      <h2>{{ titulo() }}</h2>
      <p>{{ texto() }}</p>

      <ion-button expand="block" (click)="cerrar()">¡Genial!</ion-button>
      @if (logro.tipo === 'accesorio') {
        <ion-button expand="block" fill="clear" (click)="irAlArmario()">Ponérselo en el armario</ion-button>
      }
    </div>
  `,
  styles: `
    .celebracion {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 28px 24px 20px;
      text-align: center;
      background: var(--ea-fondo);
    }
    .escenario {
      position: relative;
      display: grid;
      place-items: center;
      width: 200px;
      height: 200px;
    }
    .destello {
      position: absolute;
      inset: 10px;
      border-radius: 50%;
      background: radial-gradient(circle, var(--ea-menta) 0 55%, transparent 56%);
      animation: latido 2s ease-in-out infinite;
    }
    .pupi {
      position: relative;
      transform: scale(0.3);
      opacity: 0;
      transition:
        transform 0.7s cubic-bezier(0.3, 1.6, 0.5, 1),
        opacity 0.3s ease;
    }
    .pupi--aparece {
      transform: scale(1);
      opacity: 1;
    }
    h2 {
      margin: 8px 0 6px;
      font-size: 1.6rem;
      font-weight: 900;
      color: var(--ea-bosque);
    }
    p {
      margin: 0 0 20px;
      color: var(--ea-texto-suave);
      font-weight: 600;
    }
    ion-button {
      width: 100%;
    }
    @keyframes latido {
      0%,
      100% {
        transform: scale(1);
      }
      50% {
        transform: scale(1.06);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .pupi {
        transition: none;
      }
      .destello {
        animation: none;
      }
    }
  `,
})
export class CrecimientoComponent implements OnInit {
  private readonly modal = inject(ModalController);
  private readonly router = inject(Router);
  private readonly celebracion = inject(CelebracionService);

  @Input() logro!: Logro;

  readonly visible = signal(false);

  readonly titulo = computed(() =>
    this.logro.tipo === 'etapa' ? TEXTOS_ETAPA[this.logro.etapa].titulo : '¡Nuevo accesorio!',
  );

  readonly texto = computed(() =>
    this.logro.tipo === 'etapa'
      ? TEXTOS_ETAPA[this.logro.etapa].texto
      : `Por tus check-ins, Pupi ganó ${this.logro.nombre}. ¡Se ve increíble!`,
  );

  ngOnInit(): void {
    setTimeout(() => {
      this.visible.set(true);
      this.celebracion.celebrar('grande');
    }, 250);
  }

  cerrar(): void {
    this.modal.dismiss();
  }

  irAlArmario(): void {
    this.modal.dismiss();
    this.router.navigateByUrl('/perfil');
  }
}
