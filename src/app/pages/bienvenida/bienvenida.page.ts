import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { calendarOutline, chatbubblesOutline, heartOutline, leafOutline, lockClosedOutline } from 'ionicons/icons';

import { AuthService } from '../../core/services/auth.service';
import { EstadoPupi, EtapaPupi, PupiComponent } from '../../shared/components/pupi.component';

interface Paso {
  titulo: string;
  texto: string;
  estado: EstadoPupi;
}

/**
 * Bienvenida guiada: tres pantallas con Pupi que se muestran después de crear la cuenta.
 */
@Component({
  selector: 'app-bienvenida',
  templateUrl: './bienvenida.page.html',
  styleUrls: ['./bienvenida.page.scss'],
  imports: [IonContent, IonButton, IonIcon, PupiComponent],
})
export class BienvenidaPage {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly nombre = computed(() => this.auth.usuario()?.nombre.split(' ')[0] ?? '');
  readonly indice = signal(0);

  readonly etapas: EtapaPupi[] = ['semilla', 'brote', 'planta', 'graduado'];

  readonly funciones = [
    { icono: 'heart-outline', texto: 'Check-in diario: cómo te sientes, qué influye y cuánto dormiste.' },
    { icono: 'leaf-outline', texto: 'Rincón de calma: respiraciones guiadas y temporizador de estudio.' },
    { icono: 'calendar-outline', texto: 'Agenda con un plan de estudio para tus exámenes.' },
    { icono: 'chatbubbles-outline', texto: 'Platica conmigo cuando necesites un consejo.' },
  ];

  readonly pasos: Paso[] = [
    {
      titulo: 'Soy Pupi',
      texto: 'Una semillita con hojas de libro. Voy a acompañarte mientras estudias y a crecer contigo.',
      estado: 'feliz',
    },
    {
      titulo: 'Así funciona',
      texto: 'Cada día que me cuentas cómo estás, crezco un poco. Estas son las cosas que podemos hacer juntos:',
      estado: 'contento',
    },
    {
      titulo: 'Tu espacio, solo tuyo',
      texto:
        'Lo que registras es privado: nadie más lo ve ni lo revisa. No soy una inteligencia artificial ni un psicólogo; ' +
        'soy un asistente con consejos preparados. Si algo pesa mucho, busca a alguien de confianza o a un profesional.',
      estado: 'tranquilo',
    },
  ];

  readonly paso = computed(() => this.pasos[this.indice()]);
  readonly ultimo = computed(() => this.indice() === this.pasos.length - 1);

  constructor() {
    addIcons({ heartOutline, leafOutline, calendarOutline, chatbubblesOutline, lockClosedOutline });
  }

  siguiente(): void {
    if (!this.ultimo()) this.indice.update((i) => i + 1);
  }

  anterior(): void {
    if (this.indice() > 0) this.indice.update((i) => i - 1);
  }

  ir(i: number): void {
    this.indice.set(i);
  }

  terminar(ruta: string): void {
    this.router.navigateByUrl(ruta, { replaceUrl: true });
  }

  /** Flechas del teclado para avanzar o regresar. */
  tecla(evento: KeyboardEvent): void {
    if (evento.key === 'ArrowRight') this.siguiente();
    if (evento.key === 'ArrowLeft') this.anterior();
  }
}
