import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  calendar,
  calendarOutline,
  chatbubbles,
  chatbubblesOutline,
  home,
  homeOutline,
  leaf,
  leafOutline,
  personCircle,
  personCircleOutline,
  statsChart,
  statsChartOutline,
} from 'ionicons/icons';

import { CampanaComponent } from './campana.component';
import { PupiComponent } from './pupi.component';

/**
 * Menú lateral de la computadora (≥ 992 px). Vive en AppComponent para que
 * también acompañe a Agenda y Perfil; en el celular no se muestra.
 */
@Component({
  selector: 'app-menu-lateral',
  templateUrl: './menu-lateral.component.html',
  styleUrls: ['./menu-lateral.component.scss'],
  imports: [RouterLink, RouterLinkActive, IonIcon, PupiComponent, CampanaComponent],
})
export class MenuLateralComponent {
  /** El check-in va aparte, como botón destacado. */
  readonly pestanasLaterales = [
    { ruta: '/tabs/inicio', etiqueta: 'Inicio', icono: 'home' },
    { ruta: '/tabs/asistente', etiqueta: 'Platica con Pupi', icono: 'chatbubbles' },
    { ruta: '/tabs/calma', etiqueta: 'Rincón de calma', icono: 'leaf' },
    { ruta: '/tabs/progreso', etiqueta: 'Mi progreso', icono: 'stats-chart' },
  ];

  readonly secundarias = [
    { ruta: '/agenda', etiqueta: 'Agenda', icono: 'calendar' },
    { ruta: '/perfil', etiqueta: 'Mi perfil', icono: 'person-circle' },
  ];

  constructor() {
    addIcons({
      add,
      home,
      homeOutline,
      chatbubbles,
      chatbubblesOutline,
      leaf,
      leafOutline,
      statsChart,
      statsChartOutline,
      calendar,
      calendarOutline,
      personCircle,
      personCircleOutline,
    });
  }
}
