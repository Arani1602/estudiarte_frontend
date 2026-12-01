import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Checkin, DatosCheckin, DatosEvento, Evento, RespuestaApi } from '../models/api.models';
import { AuthService } from './auth.service';
import { AvisoService } from './aviso.service';
import { ConexionService } from './conexion.service';

/** Cambios hechos sin conexión, en el orden en que se hicieron. */
export type Operacion =
  | { id: string; tipo: 'checkin-crear'; idLocal: number; datos: DatosCheckin & { fecha: string } }
  | { id: string; tipo: 'checkin-actualizar'; checkinId: number; datos: DatosCheckin }
  | { id: string; tipo: 'evento-crear'; idLocal: number; datos: DatosEvento }
  | { id: string; tipo: 'evento-actualizar'; eventoId: number; datos: DatosEvento }
  | { id: string; tipo: 'evento-completar'; eventoId: number; completado: boolean }
  | { id: string; tipo: 'evento-eliminar'; eventoId: number }
  | { id: string; tipo: 'estudio'; minutos: number; eventoId: number | null };

type SinId<T> = T extends unknown ? Omit<T, 'id'> : never;

const PREFIJO = 'estudiarte.cola.';
const REINTENTO_MS = 60_000;

/**
 * Cola de sincronización (modo sin conexión, escritura).
 *
 * Si no hay internet, el check-in y los cambios de la agenda se guardan aquí (en el
 * teléfono, separados por usuario) y la app los muestra como si ya estuvieran hechos.
 * Al volver la conexión se envían al servidor en el mismo orden. Lo creado sin conexión
 * usa ids negativos temporales, que se cambian por los reales al enviarlo.
 */
@Injectable({ providedIn: 'root' })
export class ColaService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly aviso = inject(AvisoService);
  private readonly conexion = inject(ConexionService);
  private readonly url = environment.apiUrl;

  readonly operaciones = signal<Operacion[]>([]);
  readonly pendientes = computed(() => this.operaciones().length);
  /** Aumenta cada vez que termina una sincronización (las pantallas pueden recargarse). */
  readonly sincronizaciones = signal(0);

  private enviando = false;

  constructor() {
    // Cada usuario tiene su propia cola
    effect(() => {
      this.auth.usuario();
      this.operaciones.set(this.leer());
    });
    // Al volver la conexión, se envía lo pendiente
    effect(() => {
      if (this.conexion.enLinea() && this.pendientes()) void this.sincronizar();
    });
    // Por si el navegador dice "en línea" pero el servidor no respondía: reintento periódico
    setInterval(() => this.pendientes() && void this.sincronizar(), REINTENTO_MS);
  }

  // -----------------------------------------------------------------
  //  Guardar cambios sin conexión
  // -----------------------------------------------------------------

  /** Id temporal (negativo) para lo creado sin conexión. */
  idLocal(): number {
    return -Date.now() - Math.floor(Math.random() * 1000);
  }

  agregar(op: SinId<Operacion>): void {
    this.guardar([...this.operaciones(), { ...op, id: crypto.randomUUID() } as Operacion]);
  }

  /** Editar un check-in que aún no se envía: se cambia la operación original. */
  editarCheckinLocal(idLocal: number, datos: DatosCheckin): boolean {
    let cambio = false;
    const ops = this.operaciones().map((o) => {
      if (o.tipo === 'checkin-crear' && o.idLocal === idLocal) {
        cambio = true;
        return { ...o, datos: { ...datos, fecha: o.datos.fecha } };
      }
      return o;
    });
    if (cambio) this.guardar(ops);
    return cambio;
  }

  /** Borrar un pendiente que aún no se envía: se olvidan todas sus operaciones. */
  olvidarEvento(idLocal: number): void {
    this.guardar(
      this.operaciones()
        .filter((o) => !(o.tipo === 'evento-crear' && o.idLocal === idLocal))
        .filter((o) => !('eventoId' in o && o.eventoId === idLocal && o.tipo !== 'estudio'))
        .map((o) => (o.tipo === 'estudio' && o.eventoId === idLocal ? { ...o, eventoId: null } : o)),
    );
  }

  // -----------------------------------------------------------------
  //  Mostrar lo pendiente como si ya estuviera hecho
  // -----------------------------------------------------------------

  /** Aplica a la lista de la agenda los cambios que aún no se envían. */
  aplicarEventos(lista: Evento[]): Evento[] {
    let eventos = [...lista];
    for (const o of this.operaciones()) {
      if (o.tipo === 'evento-crear') {
        eventos.push({ ...o.datos, id: o.idLocal, completado: false, creado_en: '', pendiente: true });
      } else if (o.tipo === 'evento-actualizar') {
        eventos = eventos.map((e) => (e.id === o.eventoId ? { ...e, ...o.datos, pendiente: true } : e));
      } else if (o.tipo === 'evento-completar') {
        eventos = eventos.map((e) => (e.id === o.eventoId ? { ...e, completado: o.completado, pendiente: true } : e));
      } else if (o.tipo === 'evento-eliminar') {
        eventos = eventos.filter((e) => e.id !== o.eventoId);
      }
    }
    return eventos.sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora ?? '99').localeCompare(b.hora ?? '99'));
  }

  /** El check-in de una fecha tal como quedará al enviar lo pendiente. */
  aplicarCheckin(fecha: string, delServidor: Checkin | null): Checkin | null {
    let checkin = delServidor;
    for (const o of this.operaciones()) {
      if (o.tipo === 'checkin-crear' && o.datos.fecha === fecha) {
        checkin = this.checkinLocal(o.idLocal, o.datos);
      } else if (o.tipo === 'checkin-actualizar' && checkin && checkin.id === o.checkinId) {
        checkin = { ...checkin, ...this.checkinLocal(checkin.id, { ...o.datos, fecha }), creado_en: checkin.creado_en };
      }
    }
    return checkin;
  }

  checkinLocal(id: number, datos: DatosCheckin & { fecha?: string }): Checkin {
    return {
      id,
      fecha: datos.fecha ?? '',
      animo: datos.animo,
      horas_sueno: datos.horas_sueno,
      nota: datos.nota ?? null,
      cosas_buenas: datos.cosas_buenas ?? [],
      factores: datos.factores,
      creado_en: '',
      pendiente: true,
    };
  }

  // -----------------------------------------------------------------
  //  Envío al servidor
  // -----------------------------------------------------------------

  async sincronizar(): Promise<void> {
    if (this.enviando || !this.pendientes() || !this.auth.usuario()) return;
    this.enviando = true;
    const ids = new Map<number, number>(); // id temporal -> id real
    const real = (id: number | null) => (id !== null && id < 0 ? (ids.get(id) ?? null) : id);
    let enviados = 0;
    let descartados = 0;

    try {
      while (this.operaciones().length) {
        const op = this.operaciones()[0];
        try {
          await this.enviar(op, ids, real);
          enviados++;
        } catch (e) {
          const err = e as HttpErrorResponse;
          if (err.status === 0 || err.status === 401 || err.status >= 500) break; // se reintenta después
          descartados++; // el servidor lo rechazó (por ejemplo, ya no es válido): no se reintenta
        }
        this.guardar(this.operaciones().filter((o) => o.id !== op.id));
      }
    } finally {
      this.enviando = false;
    }

    if (enviados || descartados) this.sincronizaciones.update((n) => n + 1);
    if (enviados) void this.aviso.exito('Listo: se enviaron los cambios que guardaste sin conexión.');
    if (descartados) void this.aviso.error(`${descartados === 1 ? 'Un cambio' : descartados + ' cambios'} guardado sin conexión ya no se pudo enviar.`);
  }

  private async enviar(op: Operacion, ids: Map<number, number>, real: (id: number | null) => number | null): Promise<void> {
    const pedir = <T>(o: import('rxjs').Observable<RespuestaApi<T>>) => firstValueFrom(o.pipe(map((r) => r.datos)));
    switch (op.tipo) {
      case 'checkin-crear':
        try {
          const c = await pedir(this.http.post<RespuestaApi<Checkin>>(`${this.url}/checkins`, op.datos));
          ids.set(op.idLocal, c.id);
        } catch (e) {
          // Si ese día ya tenía check-in (por ejemplo, lo hizo en otro dispositivo), se actualiza
          if ((e as HttpErrorResponse).status !== 422) throw e;
          const [existente] = await pedir(
            this.http.get<RespuestaApi<Checkin[]>>(`${this.url}/checkins`, { params: { desde: op.datos.fecha, hasta: op.datos.fecha } }),
          );
          if (!existente) throw e;
          const { fecha: _f, ...datos } = op.datos;
          await pedir(this.http.put<RespuestaApi<Checkin>>(`${this.url}/checkins/${existente.id}`, datos));
          ids.set(op.idLocal, existente.id);
        }
        return;
      case 'checkin-actualizar': {
        const id = real(op.checkinId);
        if (id === null) return;
        await pedir(this.http.put<RespuestaApi<Checkin>>(`${this.url}/checkins/${id}`, op.datos));
        return;
      }
      case 'evento-crear': {
        const e = await pedir(this.http.post<RespuestaApi<Evento>>(`${this.url}/eventos`, op.datos));
        ids.set(op.idLocal, e.id);
        return;
      }
      case 'evento-actualizar': {
        const id = real(op.eventoId);
        if (id !== null) await pedir(this.http.put<RespuestaApi<Evento>>(`${this.url}/eventos/${id}`, op.datos));
        return;
      }
      case 'evento-completar': {
        const id = real(op.eventoId);
        if (id !== null) await pedir(this.http.put<RespuestaApi<Evento>>(`${this.url}/eventos/${id}/completado`, { completado: op.completado }));
        return;
      }
      case 'evento-eliminar': {
        const id = real(op.eventoId);
        if (id !== null) await firstValueFrom(this.http.delete(`${this.url}/eventos/${id}`));
        return;
      }
      case 'estudio':
        await pedir(this.http.post<RespuestaApi<unknown>>(`${this.url}/estudio`, { minutos: op.minutos, evento_id: real(op.eventoId) }));
        return;
    }
  }

  // -----------------------------------------------------------------
  //  Almacenamiento
  // -----------------------------------------------------------------

  private clave(): string | null {
    const u = this.auth.usuario();
    return u ? PREFIJO + u.id : null;
  }

  private leer(): Operacion[] {
    const clave = this.clave();
    if (!clave) return [];
    try {
      return JSON.parse(localStorage.getItem(clave) ?? '[]') as Operacion[];
    } catch {
      return [];
    }
  }

  private guardar(ops: Operacion[]): void {
    this.operaciones.set(ops);
    const clave = this.clave();
    if (!clave) return;
    try {
      if (ops.length) localStorage.setItem(clave, JSON.stringify(ops));
      else localStorage.removeItem(clave);
    } catch {
      /* sin almacenamiento: la cola vive solo mientras la app esté abierta */
    }
  }
}
