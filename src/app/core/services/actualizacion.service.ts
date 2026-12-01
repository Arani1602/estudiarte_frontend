import { Injectable, inject } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { sparklesOutline } from 'ionicons/icons';
import { filter } from 'rxjs';

/**
 * Versión instalada (PWA): cuando se publica una versión nueva, el service worker la
 * descarga en segundo plano y aquí se ofrece aplicarla con un aviso.
 */
@Injectable({ providedIn: 'root' })
export class ActualizacionService {
  private readonly sw = inject(SwUpdate);
  private readonly toast = inject(ToastController);

  constructor() {
    addIcons({ sparklesOutline });
  }

  iniciar(): void {
    if (!this.sw.isEnabled) return; // en desarrollo no hay service worker

    this.sw.versionUpdates
      .pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'))
      .subscribe(() => void this.ofrecer());

    // Si la versión guardada quedó dañada, se recarga para traer una limpia
    this.sw.unrecoverable.subscribe(() => document.location.reload());
  }

  private async ofrecer(): Promise<void> {
    const t = await this.toast.create({
      message: 'Hay una versión nueva de EstudiArte.',
      icon: 'sparkles-outline',
      position: 'bottom',
      color: 'dark',
      buttons: [{ text: 'Actualizar', handler: () => document.location.reload() }],
    });
    await t.present();
  }
}
