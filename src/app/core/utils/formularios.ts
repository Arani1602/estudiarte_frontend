import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormGroup } from '@angular/forms';

import { ErrorApi } from '../models/api.models';

/** Mensaje en español para el primer error de un control. */
export function mensajeError(control: AbstractControl | null, etiqueta: string): string {
  const e = control?.errors;
  if (!e) return '';

  if (e['servidor']) return e['servidor'];
  if (e['requerido'] || e['required']) return `El campo ${etiqueta} es obligatorio.`;
  if (e['aceptado']) return `Debes aceptar ${etiqueta}.`;
  if (e['correo']) return `Escribe un ${etiqueta} válido.`;
  if (e['minimo']) return `El campo ${etiqueta} debe tener al menos ${e['minimo'].min} caracteres.`;
  if (e['maximo']) return `El campo ${etiqueta} no puede tener más de ${e['maximo'].max} caracteres.`;
  if (e['formato']) return `El formato de ${etiqueta} no es válido.`;
  if (e['rango']) return `El campo ${etiqueta} debe estar entre ${e['rango'].min} y ${e['rango'].max}.`;
  if (e['passwordFuerte'])
    return 'La contraseña debe tener al menos 8 caracteres, una mayúscula, una minúscula y un número.';
  if (e['noCoincide']) return 'Las contraseñas no coinciden.';
  if (e['cantidadMin']) return `Selecciona al menos ${e['cantidadMin'].min} en ${etiqueta}.`;
  if (e['cantidadMax']) return `Selecciona como máximo ${e['cantidadMax'].max} en ${etiqueta}.`;
  if (e['mediaHora']) return `El campo ${etiqueta} debe ir en intervalos de media hora.`;
  return `El valor de ${etiqueta} no es válido.`;
}

/**
 * Coloca en el formulario los errores de validación (422) que devolvió la API
 * y regresa un mensaje general para mostrar en un aviso.
 */
export function aplicarErroresApi(form: FormGroup, err: HttpErrorResponse): string {
  if (err.status === 0) {
    return 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.';
  }

  const cuerpo = err.error as ErrorApi | null;

  if (err.status === 422 && cuerpo?.errores) {
    for (const [campo, mensajes] of Object.entries(cuerpo.errores)) {
      const control = form.get(campo);
      if (control) {
        control.setErrors({ ...(control.errors ?? {}), servidor: mensajes[0] });
        control.markAsTouched();
      }
    }
  }

  return cuerpo?.mensaje ?? 'Ocurrió un error inesperado. Intenta de nuevo.';
}

/** Recorta espacios de todos los valores de texto antes de enviarlos. */
export function valoresLimpios<T extends object>(form: FormGroup, sinRecortar: string[] = []): T {
  const valores = { ...form.getRawValue() } as Record<string, unknown>;
  for (const [clave, valor] of Object.entries(valores)) {
    if (typeof valor === 'string' && !sinRecortar.includes(clave)) {
      valores[clave] = valor.trim();
    }
  }
  return valores as T;
}
