import { Component, input } from '@angular/core';

/**
 * Encabezado con fondo de ola (estilo de la app).
 * El contenido proyectado se coloca sobre la ola.
 *
 * Con la clase `ola-lateral` en el host, en pantallas grandes se convierte en
 * un panel a lo alto (usado en inicio de sesión y registro).
 */
@Component({
  selector: 'app-ola',
  template: `
    <div class="ola" [style.--alto.px]="alto()">
      <div class="ola__contenido"><ng-content /></div>
      <svg class="ola__forma" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0 H400 V30 C330 62 270 8 200 30 C130 52 70 10 0 34 Z" />
      </svg>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .ola {
      position: relative;
      background: var(--ea-menta);
      padding-bottom: 8px;
      min-height: var(--alto);
    }
    .ola__contenido {
      position: relative;
      z-index: 1;
    }
    .ola__forma {
      position: absolute;
      left: 0;
      right: 0;
      bottom: -40px;
      width: 100%;
      height: 48px;
      fill: var(--ea-menta);
    }
    @media (min-width: 992px) {
      :host(.ola-lateral) {
        height: 100%;
      }
      :host(.ola-lateral) .ola {
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 0 40px 40px 0;
      }
      :host(.ola-lateral) .ola__forma {
        display: none;
      }
    }
  `,
})
export class OlaComponent {
  /** Alto mínimo del área de la ola (px). */
  readonly alto = input(0);
}
