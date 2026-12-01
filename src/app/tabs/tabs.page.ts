import { Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  add,
  addCircle,
  addCircleOutline,
  chatbubbles,
  chatbubblesOutline,
  home,
  homeOutline,
  leaf,
  leafOutline,
  statsChart,
  statsChartOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-tabs',
  templateUrl: 'tabs.page.html',
  styleUrls: ['tabs.page.scss'],
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
})
export class TabsPage {
  readonly pestanas = [
    { ruta: 'inicio', etiqueta: 'Inicio', icono: 'home', central: false },
    { ruta: 'asistente', etiqueta: 'Pupi', icono: 'chatbubbles', central: false },
    { ruta: 'checkin', etiqueta: 'Check-in', icono: 'add-circle', central: true },
    { ruta: 'calma', etiqueta: 'Calma', icono: 'leaf', central: false },
    { ruta: 'progreso', etiqueta: 'Progreso', icono: 'stats-chart', central: false },
  ];

  constructor() {
    addIcons({
      add,
      home,
      homeOutline,
      addCircle,
      addCircleOutline,
      chatbubbles,
      chatbubblesOutline,
      leaf,
      leafOutline,
      statsChart,
      statsChartOutline,
    });
  }
}
