import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonInput,
  IonInputPasswordToggle,
  IonSpinner,
} from '@ionic/angular';

import { OlaComponent } from '../../../shared/components/ola.component';
import { PupiComponent } from '../../../shared/components/pupi.component';
import { DatosLogin } from '../../../core/models/api.models';
import { AuthService } from '../../../core/services/auth.service';
import { AvisoService } from '../../../core/services/aviso.service';
import { aplicarErroresApi, mensajeError, valoresLimpios } from '../../../core/utils/formularios';
import { correo, longitud, requerido } from '../../../core/validators/validadores';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['../auth.scss'],
  imports: [ReactiveFormsModule, RouterLink, OlaComponent, PupiComponent, IonContent, IonInput, IonInputPasswordToggle, IonButton, IonSpinner],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly aviso = inject(AvisoService);
  private readonly router = inject(Router);

  readonly enviando = signal(false);
  readonly mensajeError = mensajeError;

  readonly form = inject(FormBuilder).nonNullable.group({
    correo: ['', [requerido, correo, longitud(0, 120)]],
    password: ['', [requerido, longitud(0, 72)]],
  });

  iniciarSesion(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.enviando.set(true);
    this.auth.login(valoresLimpios<DatosLogin>(this.form, ['password'])).subscribe({
      next: (usuario) => {
        this.enviando.set(false);
        this.form.reset();
        this.aviso.exito(`¡Hola de nuevo, ${usuario.nombre.split(' ')[0]}!`);
        this.router.navigateByUrl('/tabs/inicio', { replaceUrl: true });
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.aviso.error(aplicarErroresApi(this.form, err));
      },
    });
  }
}
