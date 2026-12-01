import { Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { IonApp, IonRouterOutlet } from '@ionic/angular';
import { filter, map } from 'rxjs';

import { ActualizacionService } from './core/services/actualizacion.service';
import { AuthService } from './core/services/auth.service';
import { ColaService } from './core/services/cola.service';
import { ConexionService } from './core/services/conexion.service';
import { NotificacionService } from './core/services/notificacion.service';
import { RecordatoriosService } from './core/services/recordatorios.service';
import { TemaService } from './core/services/tema.service';
import { MenuLateralComponent } from './shared/components/menu-lateral.component';

/** Pantallas que se ven sin menú lateral (pantalla completa). */
const SIN_MENU = ['/login', '/registro', '/bienvenida'];

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet, MenuLateralComponent],
})
export class AppComponent {
  // Aplica el tema guardado (claro por defecto) desde el arranque
  private readonly tema = inject(TemaService);
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  private readonly avisos = inject(NotificacionService);
  readonly conexion = inject(ConexionService);
  private readonly recordatorios = inject(RecordatoriosService);
  readonly cola = inject(ColaService);

  constructor() {
    inject(ActualizacionService).iniciar();

    // Cada cambio de pantalla revisa si hay avisos nuevos (el servicio limita a una vez por minuto)
    effect(() => {
      this.url();
      this.avisos.cargar();
      void this.recordatorios.programar();
    });
  }

  /** En computadora, el menú lateral acompaña a todas las pantallas de la app. */
  readonly conMenu = computed(
    () => this.auth.usuario() !== null && !SIN_MENU.some((ruta) => this.url().startsWith(ruta)),
  );
}
