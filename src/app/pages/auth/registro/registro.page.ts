import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  IonButton,
  IonCheckbox,
  IonContent,
  IonInput,
  IonInputPasswordToggle,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
} from '@ionic/angular';

import { OlaComponent } from '../../../shared/components/ola.component';
import { PupiComponent } from '../../../shared/components/pupi.component';
import { DatosRegistro } from '../../../core/models/api.models';
import { AuthService } from '../../../core/services/auth.service';
import { AvisoService } from '../../../core/services/aviso.service';
import { aplicarErroresApi, mensajeError, valoresLimpios } from '../../../core/utils/formularios';
import {
  PATRON_CARRERA,
  aceptado,
  PATRON_NOMBRE,
  coinciden,
  correo,
  longitud,
  passwordFuerte,
  patron,
  rango,
  requerido,
} from '../../../core/validators/validadores';

@Component({
  selector: 'app-registro',
  templateUrl: './registro.page.html',
  styleUrls: ['../auth.scss'],
  imports: [
    ReactiveFormsModule,
    RouterLink,
    OlaComponent,
    PupiComponent,
    IonContent,
    IonInput,
    IonInputPasswordToggle,
    IonSelect,
    IonSelectOption,
    IonCheckbox,
    IonNote,
    IonButton,
    IonSpinner,
  ],
})
export class RegistroPage {
  private readonly auth = inject(AuthService);
  private readonly aviso = inject(AvisoService);
  private readonly router = inject(Router);

  readonly enviando = signal(false);
  readonly mensajeError = mensajeError;
  readonly semestres = Array.from({ length: 12 }, (_, i) => i + 1);

  readonly form = inject(FormBuilder).nonNullable.group(
    {
      nombre: ['', [requerido, longitud(2, 80), patron(PATRON_NOMBRE)]],
      correo: ['', [requerido, correo, longitud(0, 120)]],
      carrera: ['', [requerido, longitud(2, 100), patron(PATRON_CARRERA)]],
      semestre: [null as number | null, [requerido, rango(1, 12)]],
      password: ['', [requerido, longitud(0, 72), passwordFuerte]],
      password_confirmacion: ['', [requerido]],
      acepta_aviso: [false, [aceptado]],
    },
    { validators: [coinciden('password', 'password_confirmacion')] },
  );

  registrarse(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const datos = valoresLimpios<DatosRegistro>(this.form, ['password', 'password_confirmacion']);

    this.enviando.set(true);
    this.auth.registro(datos).subscribe({
      next: (usuario) => {
        this.enviando.set(false);
        this.form.reset();
        this.aviso.exito(`¡Bienvenido/a a EstudiArte, ${usuario.nombre.split(' ')[0]}!`);
        this.router.navigateByUrl('/bienvenida', { replaceUrl: true });
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.aviso.error(aplicarErroresApi(this.form, err));
      },
    });
  }
}
