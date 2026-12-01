import { Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { alertCircleOutline, checkmarkCircleOutline, cloudOfflineOutline } from 'ionicons/icons';

/** Mensajes breves (toasts) para informar al usuario. */
@Injectable({ providedIn: 'root' })
export class AvisoService {
  private readonly toast = inject(ToastController);

  constructor() {
    addIcons({ checkmarkCircleOutline, alertCircleOutline, cloudOfflineOutline });
  }

  exito(mensaje: string): Promise<void> {
    return this.mostrar(mensaje, 'success', 'checkmark-circle-outline');
  }

  /** Se guardó en el teléfono y se enviará solo al volver el internet. */
  sinConexion(mensaje: string): Promise<void> {
    return this.mostrar(mensaje, 'dark', 'cloud-offline-outline');
  }

  error(mensaje: string): Promise<void> {
    return this.mostrar(mensaje, 'danger', 'alert-circle-outline');
  }

  private async mostrar(mensaje: string, color: string, icon: string): Promise<void> {
    const t = await this.toast.create({
      message: mensaje,
      color,
      icon,
      duration: 3000,
      position: 'top',
    });
    await t.present();
  }
}
