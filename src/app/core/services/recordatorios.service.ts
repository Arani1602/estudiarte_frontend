import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications, LocalNotificationSchema } from '@capacitor/local-notifications';
import { firstValueFrom } from 'rxjs';

import { AuthService } from './auth.service';
import { CheckinService } from './checkin.service';
import { EventoService } from './evento.service';

const CLAVE = 'estudiarte.recordatorios';

/** Rangos de ids de cada tipo (para poder cancelarlos por separado). */
const ID = { checkin: 100, evento: 200, dormir: 300, pomodoro: 400 };
const DIAS = 7;
const HORA_AVISO_EVENTO = 19; // la tarde anterior

interface Preferencias {
  activos: boolean;
  horaCheckin: string; // HH:MM
}

/**
 * Notificaciones reales del teléfono (solo en la app de Android).
 * Se programan en el propio teléfono, sin servidor: funcionan aunque no haya internet.
 * En la web este servicio no hace nada (ahí está la campanita).
 */
@Injectable({ providedIn: 'root' })
export class RecordatoriosService {
  private readonly auth = inject(AuthService);
  private readonly checkins = inject(CheckinService);
  private readonly eventos = inject(EventoService);
  private readonly router = inject(Router);

  readonly disponible = Capacitor.isNativePlatform();
  readonly preferencias = signal<Preferencias>(leer());
  private ultimaProgramacion = 0;

  constructor() {
    if (!this.disponible) return;
    // Al tocar una notificación se abre la pantalla correspondiente
    void LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
      const ruta = notification.extra?.ruta as string | undefined;
      if (ruta) void this.router.navigateByUrl(ruta);
    });
  }

  /** Activa los recordatorios (pide permiso al teléfono). Devuelve false si se negó. */
  async activar(horaCheckin = this.preferencias().horaCheckin): Promise<boolean> {
    if (!this.disponible) return false;
    const permiso = await LocalNotifications.requestPermissions();
    if (permiso.display !== 'granted') return false;
    this.guardar({ activos: true, horaCheckin });
    await this.programar(true);
    return true;
  }

  async desactivar(): Promise<void> {
    this.guardar({ ...this.preferencias(), activos: false });
    await this.cancelar((id) => id < ID.pomodoro);
  }

  async cambiarHora(horaCheckin: string): Promise<void> {
    this.guardar({ ...this.preferencias(), horaCheckin });
    await this.programar(true);
  }

  /**
   * Vuelve a calcular los recordatorios con los datos actuales (check-in de hoy, agenda,
   * meta de sueño). Se llama al abrir la app y al cambiar algo; como máximo una vez por minuto.
   */
  async programar(forzar = false): Promise<void> {
    if (!this.disponible || !this.preferencias().activos || !this.auth.usuario()) return;
    if (!forzar && Date.now() - this.ultimaProgramacion < 60_000) return;
    this.ultimaProgramacion = Date.now();

    const [hoy, agenda] = await Promise.all([
      firstValueFrom(this.checkins.hoy()).catch(() => null),
      firstValueFrom(this.eventos.listar()).catch(() => []),
    ]);

    const avisos: LocalNotificationSchema[] = [];
    const ahora = new Date();
    const enDia = (dias: number, hhmm: string) => {
      const [h, m] = hhmm.split(':').map(Number);
      const f = new Date();
      f.setDate(f.getDate() + dias);
      f.setHours(h, m, 0, 0);
      return f;
    };

    // Check-in diario: los próximos 7 días (hoy no, si ya lo hizo)
    for (let d = 0; d < DIAS; d++) {
      const cuando = enDia(d, this.preferencias().horaCheckin);
      if (cuando <= ahora || (d === 0 && hoy)) continue;
      avisos.push(this.aviso(ID.checkin + d, 'Pupi te espera 🌱', '¿Cómo te sientes hoy? Tu check-in solo toma un minuto.', cuando, '/tabs/checkin'));
    }

    // Exámenes, exposiciones y entregas: la tarde anterior
    const etiquetas: Record<string, string> = { examen: 'Mañana tienes examen', exposicion: 'Mañana expones', entrega: 'Mañana es la entrega' };
    agenda
      .filter((e) => !e.completado && etiquetas[e.tipo])
      .slice(0, 50)
      .forEach((e, i) => {
        const [y, mo, d] = e.fecha.split('-').map(Number);
        const cuando = new Date(y, mo - 1, d - 1, HORA_AVISO_EVENTO, 0, 0);
        if (cuando > ahora) {
          avisos.push(this.aviso(ID.evento + i, etiquetas[e.tipo], `${e.titulo} (${e.materia}). Repasa un poco y duerme bien.`, cuando, '/agenda'));
        }
      });

    // Hora de dormir: media hora antes de la meta, las próximas 7 noches
    const meta = this.auth.usuario()?.hora_dormir;
    if (meta) {
      const [h, m] = meta.split(':').map(Number);
      const antes = new Date(2000, 0, 1, h, m - 30);
      const hhmm = `${antes.getHours()}:${antes.getMinutes()}`;
      for (let d = 0; d < DIAS; d++) {
        const cuando = enDia(d, hhmm);
        if (cuando > ahora) {
          avisos.push(this.aviso(ID.dormir + d, 'Hora de descansar 🌙', `En 30 minutos es tu hora de dormir (${meta}). Deja el celular.`, cuando, '/tabs/inicio'));
        }
      }
    }

    await this.cancelar((id) => id < ID.pomodoro);
    if (avisos.length) await LocalNotifications.schedule({ notifications: avisos });
  }

  /** Aviso de fin de fase del Pomodoro (aunque la pantalla esté bloqueada). */
  async programarPomodoro(finEn: number, fase: 'enfoque' | 'descanso' | 'descanso_largo'): Promise<void> {
    if (!this.disponible) return;
    await this.cancelarPomodoro();
    const permiso = await LocalNotifications.checkPermissions();
    if (permiso.display !== 'granted') return;
    const [titulo, texto] =
      fase === 'enfoque'
        ? ['¡Sesión de enfoque terminada!', 'Buen trabajo. Toma tu descanso: estírate y toma agua.']
        : ['Se acabó el descanso', '¿Listo para otra sesión de enfoque?'];
    await LocalNotifications.schedule({ notifications: [this.aviso(ID.pomodoro, titulo, texto, new Date(finEn), '/tabs/calma')] });
  }

  async cancelarPomodoro(): Promise<void> {
    if (this.disponible) await this.cancelar((id) => id === ID.pomodoro);
  }

  // -----------------------------------------------------------------

  private aviso(id: number, title: string, body: string, at: Date, ruta: string): LocalNotificationSchema {
    return { id, title, body, schedule: { at, allowWhileIdle: true }, extra: { ruta }, smallIcon: 'ic_stat_estudiarte' };
  }

  private async cancelar(filtro: (id: number) => boolean): Promise<void> {
    const { notifications } = await LocalNotifications.getPending();
    const ids = notifications.filter((n) => filtro(n.id)).map((n) => ({ id: n.id }));
    if (ids.length) await LocalNotifications.cancel({ notifications: ids });
  }

  private guardar(p: Preferencias): void {
    this.preferencias.set(p);
    try {
      localStorage.setItem(CLAVE, JSON.stringify(p));
    } catch {
      /* sin almacenamiento: dura mientras la app esté abierta */
    }
  }
}

function leer(): Preferencias {
  try {
    return { activos: false, horaCheckin: '20:00', ...JSON.parse(localStorage.getItem(CLAVE) ?? '{}') };
  } catch {
    return { activos: false, horaCheckin: '20:00' };
  }
}

