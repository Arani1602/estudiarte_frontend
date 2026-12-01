import { Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { IonContent, IonLabel, IonSegment, IonSegmentButton } from '@ionic/angular';

import { OlaComponent } from '../../shared/components/ola.component';
import { PomodoroComponent } from './pomodoro.component';
import { RespiracionComponent } from './respiracion.component';

/**
 * Rincón de calma: funciona por completo en el dispositivo, sin conexión.
 * Con `?rapido=1` ("Necesito calmarme") abre la respiración y la inicia de inmediato.
 */
@Component({
  selector: 'app-calma',
  template: `
    <ion-content [fullscreen]="true">
      <app-ola>
        <header class="encabezado">
          <span class="etiqueta">Rincón de calma</span>
          <h1>{{ titulo() }}</h1>
          <ion-segment [value]="vista()" (ionChange)="cambiar($event.detail.value)">
            <ion-segment-button value="respirar"><ion-label>Respirar</ion-label></ion-segment-button>
            <ion-segment-button value="enfoque"><ion-label>Enfocarme</ion-label></ion-segment-button>
          </ion-segment>
        </header>
      </app-ola>

      <div class="contenedor">
        @if (vista() === 'respirar') {
          <app-respiracion />
        } @else {
          <app-pomodoro />
        }
      </div>
    </ion-content>
  `,
  styles: `
    .encabezado {
      max-width: 480px;
      margin: 0 auto;
      padding: calc(16px + var(--ion-safe-area-top, 0px)) 20px 4px;
      text-align: center;
    }
    .etiqueta {
      font-size: 0.75rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--ea-verde);
    }
    h1 {
      margin: 4px 0 14px;
      font-size: 1.5rem;
    }
    ion-segment {
      --background: color-mix(in srgb, var(--ea-fondo) 70%, transparent);
    }
    .contenedor {
      max-width: 520px;
      margin: 0 auto;
      padding: 52px 16px 110px;
    }
  `,
  imports: [IonContent, IonSegment, IonSegmentButton, IonLabel, OlaComponent, RespiracionComponent, PomodoroComponent],
})
export class CalmaPage {
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly respiracion = viewChild(RespiracionComponent);

  readonly vista = signal<'respirar' | 'enfoque'>('respirar');
  readonly rapido = signal(false);
  readonly titulo = () =>
    this.vista() === 'enfoque' ? 'Estudia con pausas' : this.rapido() ? 'Respira conmigo un minuto' : 'Respira con Pupi';

  ionViewDidEnter(): void {
    if (this.ruta.snapshot.queryParamMap.get('rapido') === '1') {
      this.vista.set('respirar');
      this.rapido.set(true);
      // Se espera a que el componente de respiración exista
      setTimeout(() => this.respiracion()?.iniciarRapido(), 50);
      // Se limpia el parámetro para que no se repita al volver a la pestaña
      this.router.navigate([], { queryParams: {}, replaceUrl: true });
    }
  }

  ionViewWillLeave(): void {
    this.rapido.set(false);
  }

  cambiar(valor: unknown): void {
    this.vista.set(valor === 'enfoque' ? 'enfoque' : 'respirar');
    this.rapido.set(false);
  }
}
