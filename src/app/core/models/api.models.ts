export interface RespuestaApi<T> {
  ok: true;
  datos: T;
}

export interface ErrorApi {
  ok: false;
  mensaje: string;
  errores?: Record<string, string[]>;
}

export interface Usuario {
  id: number;
  nombre: string;
  correo: string;
  carrera: string;
  semestre: number;
  pupi_accesorio: string | null;
  hora_dormir: string | null; // HH:MM, meta de sueño
  creado_en: string;
}

export interface Sesion {
  token: string;
  usuario: Usuario;
}

export interface DatosRegistro {
  nombre: string;
  correo: string;
  carrera: string;
  semestre: number;
  password: string;
  password_confirmacion: string;
  acepta_aviso: boolean;
}

export interface DatosLogin {
  correo: string;
  password: string;
}

export interface DatosPerfil {
  nombre: string;
  correo: string;
  carrera: string;
  semestre: number;
}

export interface DatosCambioPassword {
  password_actual: string;
  password: string;
  password_confirmacion: string;
}

// ---------------------------------------------------------------------
//  Check-in
// ---------------------------------------------------------------------
export interface Factor {
  id: number;
  clave: string;
  nombre: string;
  icono: string;
}

export interface Checkin {
  id: number;
  fecha: string; // AAAA-MM-DD
  animo: number; // 1 a 5
  horas_sueno: number;
  nota: string | null;
  cosas_buenas: string[]; // hasta 3 cosas buenas del día
  factores: string[]; // claves de factores
  creado_en: string;
  pendiente?: boolean; // guardado sin conexión, aún no llega al servidor
}

export interface DatosCheckin {
  fecha?: string;
  animo: number;
  horas_sueno: number;
  factores: string[];
  nota: string | null;
  cosas_buenas: string[];
}

export interface ResumenInicio {
  fecha: string;
  plan_estudio: PlanEstudio[];
  minutos_estudio_hoy: number;
  ultimos_dias: { fecha: string; animo: number | null }[];
  proximos_eventos: Evento[];
  pendientes_semana: number;
  semana_cargada: boolean;
  frase: string | null;
  checkin_hoy: Checkin | null;
  racha: number;
  total_checkins: number;
}

/** Escala de ánimo usada en toda la app. */
export const ANIMOS = [
  { valor: 1, emoji: '😞', etiqueta: 'Muy mal' },
  { valor: 2, emoji: '🙁', etiqueta: 'Mal' },
  { valor: 3, emoji: '😐', etiqueta: 'Regular' },
  { valor: 4, emoji: '🙂', etiqueta: 'Bien' },
  { valor: 5, emoji: '😄', etiqueta: 'Muy bien' },
] as const;

// ---------------------------------------------------------------------
//  Agenda académica
// ---------------------------------------------------------------------
export type TipoEvento = 'examen' | 'entrega' | 'exposicion' | 'otro';

export interface Evento {
  id: number;
  titulo: string;
  tipo: TipoEvento;
  materia: string;
  fecha: string; // AAAA-MM-DD
  hora: string | null; // HH:MM
  dificultad: number; // 1 a 3
  completado: boolean;
  creado_en: string;
  pendiente?: boolean; // guardado sin conexión, aún no llega al servidor
}

export interface DatosEvento {
  titulo: string;
  tipo: TipoEvento;
  materia: string;
  fecha: string;
  hora: string | null;
  dificultad: number;
}

export const TIPOS_EVENTO: { valor: TipoEvento; etiqueta: string; icono: string }[] = [
  { valor: 'examen', etiqueta: 'Examen', icono: 'school-outline' },
  { valor: 'entrega', etiqueta: 'Entrega', icono: 'document-attach-outline' },
  { valor: 'exposicion', etiqueta: 'Exposición', icono: 'easel-outline' },
  { valor: 'otro', etiqueta: 'Otro', icono: 'bookmark-outline' },
];

export const DIFICULTADES = [
  { valor: 1, etiqueta: 'Fácil' },
  { valor: 2, etiqueta: 'Media' },
  { valor: 3, etiqueta: 'Difícil' },
];

// ---------------------------------------------------------------------
//  Mi progreso
// ---------------------------------------------------------------------
export type Periodo = 'semana' | 'mes';

export interface Progreso {
  periodo: Periodo;
  desde: string;
  hasta: string;
  dias: { fecha: string; animo: number | null; horas_sueno: number | null }[];
  total_checkins: number;
  pendientes_completados: number;
  minutos_estudio: number;
  promedio_animo: number | null;
  promedio_sueno: number | null;
  factores: { clave: string; nombre: string; veces: number; animo_promedio: number; en_dias_dificiles: number }[];
  sueno: { clave: string; etiqueta: string; checkins: number; animo_promedio: number | null }[];
  carga: {
    con_pendientes: { checkins: number; animo_promedio: number | null };
    sin_pendientes: { checkins: number; animo_promedio: number | null };
  };
  hallazgos: { tipo: string; texto: string }[];
}

// ---------------------------------------------------------------------
//  Asistente
// ---------------------------------------------------------------------
export interface AccionAsistente {
  tipo: 'opcion' | 'enlace';
  valor: string; // clave de la opción o ruta de la app
  texto: string;
}

export interface MensajeAsistente {
  id: number;
  rol: 'usuario' | 'asistente';
  texto: string;
  acciones: AccionAsistente[];
  creado_en: string;
}

// ---------------------------------------------------------------------
//  Armario de Pupi
// ---------------------------------------------------------------------
export interface AccesorioArmario {
  clave: 'bufanda' | 'gorro' | 'audifonos' | 'corona';
  nombre: string;
  requiere: number; // check-ins acumulados necesarios
  desbloqueado: boolean;
}

export interface Armario {
  total_checkins: number;
  actual: string | null;
  accesorios: AccesorioArmario[];
}

// ---------------------------------------------------------------------
//  Estudio (Pomodoro) y plan de estudio
// ---------------------------------------------------------------------
export interface PlanEstudio {
  evento: Evento;
  total: number; // sesiones recomendadas en total
  hechas: number; // sesiones ya hechas para este evento
  hoy_objetivo: number; // sesiones recomendadas hoy
  hoy_hechas: number;
  dias_restantes: number;
}

// ---------------------------------------------------------------------
//  Campanita de avisos
// ---------------------------------------------------------------------
export type TipoAviso = 'checkin' | 'evento' | 'carga' | 'dormir' | 'logro' | 'estudio';

export interface Aviso {
  id: number;
  tipo: TipoAviso;
  titulo: string;
  texto: string;
  ruta: string | null; // pantalla que se abre al tocarlo
  leida: boolean;
  creado_en: string; // AAAA-MM-DD HH:MM:SS
}

export interface Avisos {
  no_leidas: number;
  avisos: Aviso[];
}
