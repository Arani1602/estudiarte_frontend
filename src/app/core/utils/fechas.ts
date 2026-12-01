import { fechaLocal } from '../services/checkin.service';

/** Convierte "AAAA-MM-DD" a Date en la zona horaria del dispositivo (sin desfases por UTC). */
export function aFecha(texto: string): Date {
  const [y, m, d] = texto.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Días que faltan desde hoy hasta la fecha (negativo si ya pasó). */
export function diasHasta(texto: string): number {
  const hoy = aFecha(fechaLocal());
  return Math.round((aFecha(texto).getTime() - hoy.getTime()) / 86_400_000);
}

/** "Hoy", "Mañana", "Ayer" o "lunes 2 de diciembre". */
export function etiquetaDia(texto: string): string {
  const dias = diasHasta(texto);
  if (dias === 0) return 'Hoy';
  if (dias === 1) return 'Mañana';
  if (dias === -1) return 'Ayer';
  const f = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).format(
    aFecha(texto),
  );
  return f.charAt(0).toUpperCase() + f.slice(1);
}

/** "lun 2" (para ejes de gráficas). */
export function etiquetaCorta(texto: string, conDiaSemana = true): string {
  const opciones: Intl.DateTimeFormatOptions = conDiaSemana ? { weekday: 'short', day: 'numeric' } : { day: 'numeric' };
  return new Intl.DateTimeFormat('es-MX', opciones).format(aFecha(texto)).replace('.', '');
}

/** Suma días a una fecha "AAAA-MM-DD". */
export function sumarDias(texto: string, dias: number): string {
  const f = aFecha(texto);
  f.setDate(f.getDate() + dias);
  return fechaLocal(f);
}
