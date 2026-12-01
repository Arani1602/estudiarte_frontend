import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/*
 * Validadores del frontend. Reflejan las mismas reglas que valida la API
 * (estudiarte_backend/src/Core/Validator.php y los controladores).
 */

export const PATRON_NOMBRE = /^\p{L}[\p{L} .'-]*$/u;
export const PATRON_CARRERA = /^[\p{L}\d][\p{L}\d .,()-]*$/u;
const PATRON_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Obligatorio, sin aceptar texto formado solo por espacios. */
export const requerido: ValidatorFn = (c) => {
  const v = c.value;
  const vacio = v === null || v === undefined || (typeof v === 'string' && v.trim() === '');
  return vacio ? { requerido: true } : null;
};

/** Casilla que debe estar marcada. */
export const aceptado: ValidatorFn = (c) => (c.value === true ? null : { aceptado: true });

export const correo: ValidatorFn = (c) =>
  !c.value || PATRON_CORREO.test(String(c.value).trim()) ? null : { correo: true };

/** 8+ caracteres con al menos una mayúscula, una minúscula y un número. */
export const passwordFuerte: ValidatorFn = (c) => {
  const v: string = c.value ?? '';
  if (!v) return null;
  const valida =
    v.length >= 8 && /[A-ZÁÉÍÓÚÑ]/.test(v) && /[a-záéíóúñ]/.test(v) && /\d/.test(v);
  return valida ? null : { passwordFuerte: true };
};

/** Texto con longitud mínima/máxima, contando sin espacios al inicio y al final. */
export function longitud(min: number, max: number): ValidatorFn {
  return (c) => {
    const v = typeof c.value === 'string' ? c.value.trim() : '';
    if (!v) return null;
    if (v.length < min) return { minimo: { min } };
    if (v.length > max) return { maximo: { max } };
    return null;
  };
}

export function patron(regex: RegExp): ValidatorFn {
  return (c) => (!c.value || regex.test(String(c.value).trim()) ? null : { formato: true });
}

export function rango(min: number, max: number): ValidatorFn {
  return (c) => {
    if (c.value === null || c.value === '' || c.value === undefined) return null;
    const n = Number(c.value);
    return Number.isFinite(n) && n >= min && n <= max ? null : { rango: { min, max } };
  };
}

/**
 * Validador de grupo: marca el control `confirmacion` con el error `noCoincide`
 * cuando su valor es distinto al de `campo`.
 */
export function coinciden(campo: string, confirmacion: string): ValidatorFn {
  return (grupo: AbstractControl): ValidationErrors | null => {
    const a = grupo.get(campo);
    const b = grupo.get(confirmacion);
    if (!a || !b) return null;

    const errores = { ...(b.errors ?? {}) };
    if (b.value && a.value !== b.value) {
      errores['noCoincide'] = true;
    } else {
      delete errores['noCoincide'];
    }
    b.setErrors(Object.keys(errores).length ? errores : null);
    return null;
  };
}

/** Lista con una cantidad de elementos entre `min` y `max`. */
export function cantidad(min: number, max: number): ValidatorFn {
  return (c) => {
    const n = Array.isArray(c.value) ? c.value.length : 0;
    if (n < min) return { cantidadMin: { min } };
    if (n > max) return { cantidadMax: { max } };
    return null;
  };
}

/** Número en intervalos de media hora (7, 7.5, 8...). */
export const mediaHora: ValidatorFn = (c) =>
  c.value === null || c.value === '' || Number.isInteger(Number(c.value) * 2) ? null : { mediaHora: true };

/** Hora en formato HH:MM de 24 horas (vacío se permite; usa `requerido` si es obligatoria). */
export const hora: ValidatorFn = (c) =>
  c.value === null || c.value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(String(c.value)) ? null : { formato: true };
