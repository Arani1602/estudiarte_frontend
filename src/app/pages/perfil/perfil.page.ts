import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonInputPasswordToggle,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { logOutOutline, moonOutline, phonePortraitOutline, sunnyOutline, trashOutline } from 'ionicons/icons';

import { DatosCambioPassword, DatosPerfil, Usuario } from '../../core/models/api.models';
import { AuthService } from '../../core/services/auth.service';
import { AvisoService } from '../../core/services/aviso.service';
import { PerfilService } from '../../core/services/perfil.service';
import { RecordatoriosService } from '../../core/services/recordatorios.service';
import { PreferenciaTema, TamanoLetra, TemaService } from '../../core/services/tema.service';
import { aplicarErroresApi, mensajeError, valoresLimpios } from '../../core/utils/formularios';
import { ArmarioComponent } from '../../shared/components/armario.component';
import { OlaComponent } from '../../shared/components/ola.component';
import { PupiComponent } from '../../shared/components/pupi.component';
import {
  PATRON_CARRERA,
  PATRON_NOMBRE,
  coinciden,
  correo,
  hora,
  longitud,
  passwordFuerte,
  patron,
  rango,
  requerido,
} from '../../core/validators/validadores';

@Component({
  selector: 'app-perfil',
  templateUrl: './perfil.page.html',
  styleUrls: ['./perfil.page.scss'],
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonToggle,
    IonButtons,
    IonBackButton,
    IonContent,
    IonInput,
    IonInputPasswordToggle,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonSelect,
    IonSelectOption,
    IonButton,
    IonIcon,
    IonSpinner,
    PupiComponent,
    ArmarioComponent,
    OlaComponent,
  ],
})
export class PerfilPage {
  private readonly auth = inject(AuthService);
  private readonly perfil = inject(PerfilService);
  private readonly aviso = inject(AvisoService);
  private readonly alerta = inject(AlertController);
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly usuario = this.auth.usuario;
  readonly tema = inject(TemaService);
  readonly recordatorios = inject(RecordatoriosService);

  readonly mensajeError = mensajeError;
  readonly semestres = Array.from({ length: 12 }, (_, i) => i + 1);
  readonly guardandoDatos = signal(false);
  readonly guardandoPassword = signal(false);
  readonly guardandoSueno = signal(false);

  /** Meta de sueño: hora a la que el estudiante quiere dormirse. */
  readonly horaDormir = this.fb.control('', [hora]);

  readonly formDatos = this.fb.group({
    nombre: ['', [requerido, longitud(2, 80), patron(PATRON_NOMBRE)]],
    correo: ['', [requerido, correo, longitud(0, 120)]],
    carrera: ['', [requerido, longitud(2, 100), patron(PATRON_CARRERA)]],
    semestre: [1, [requerido, rango(1, 12)]],
  });

  readonly formPassword = this.fb.group(
    {
      password_actual: ['', [requerido, longitud(0, 72)]],
      password: ['', [requerido, longitud(0, 72), passwordFuerte]],
      password_confirmacion: ['', [requerido]],
    },
    { validators: [coinciden('password', 'password_confirmacion')] },
  );

  constructor() {
    addIcons({ logOutOutline, trashOutline, sunnyOutline, moonOutline, phonePortraitOutline });
    const usuario = this.auth.usuario();
    if (usuario) this.cargarFormulario(usuario);
  }

  /** Al entrar, trae los datos más recientes del servidor (si hay conexión). */
  ionViewWillEnter(): void {
    this.perfil.obtener().subscribe({
      next: (u) => {
        if (!this.formDatos.dirty) this.cargarFormulario(u);
      },
      error: () => undefined, // sin conexión: se muestran los datos guardados
    });
  }

  guardarDatos(): void {
    if (this.formDatos.invalid) {
      this.formDatos.markAllAsTouched();
      return;
    }
    this.guardandoDatos.set(true);
    this.perfil.actualizar(valoresLimpios<DatosPerfil>(this.formDatos)).subscribe({
      next: (u) => {
        this.guardandoDatos.set(false);
        this.cargarFormulario(u);
        this.aviso.exito('Tus datos se actualizaron.');
      },
      error: (err: HttpErrorResponse) => {
        this.guardandoDatos.set(false);
        this.aviso.error(aplicarErroresApi(this.formDatos, err));
      },
    });
  }

  cambiarPassword(): void {
    if (this.formPassword.invalid) {
      this.formPassword.markAllAsTouched();
      return;
    }
    this.guardandoPassword.set(true);
    this.perfil.cambiarPassword(this.formPassword.getRawValue() as DatosCambioPassword).subscribe({
      next: () => {
        this.guardandoPassword.set(false);
        this.formPassword.reset();
        this.aviso.exito('Tu contraseña se cambió correctamente.');
      },
      error: (err: HttpErrorResponse) => {
        this.guardandoPassword.set(false);
        this.aviso.error(aplicarErroresApi(this.formPassword, err));
      },
    });
  }

  /** Guarda la meta de sueño; con `quitar` la elimina. */
  guardarSueno(quitar = false): void {
    const valor = quitar ? null : this.horaDormir.value || null;
    if (!quitar && this.horaDormir.invalid) {
      this.horaDormir.markAsTouched();
      return;
    }
    if (!quitar && !valor) {
      this.horaDormir.setErrors({ requerido: true });
      this.horaDormir.markAsTouched();
      return;
    }
    this.guardandoSueno.set(true);
    this.perfil.metaSueno(valor).subscribe({
      next: (u) => {
        this.guardandoSueno.set(false);
        this.horaDormir.reset(u.hora_dormir ?? '');
        void this.recordatorios.programar(true); // la hora de dormir cambió
        this.aviso.exito(
          u.hora_dormir
            ? `Listo: Pupi te recordará descansar antes de las ${u.hora_dormir}.`
            : 'Quitaste tu meta de sueño.',
        );
      },
      error: (err: HttpErrorResponse) => {
        this.guardandoSueno.set(false);
        const mensaje = err.status === 0 ? 'No hay conexión con el servidor.' : err.error?.errores?.hora_dormir?.[0];
        if (err.status === 422 && mensaje) this.horaDormir.setErrors({ servidor: mensaje });
        this.aviso.error(mensaje ?? 'No pudimos guardar tu meta de sueño.');
      },
    });
  }

  async alternarRecordatorios(activar: boolean): Promise<void> {
    if (!activar) {
      await this.recordatorios.desactivar();
      return;
    }
    if (!(await this.recordatorios.activar())) {
      this.aviso.error('Para recibir recordatorios, permite las notificaciones de EstudiArte en los ajustes del teléfono.');
    } else {
      this.aviso.exito('¡Listo! Pupi te avisará aunque la app esté cerrada.');
    }
  }

  cambiarHoraRecordatorio(valor: unknown): void {
    if (typeof valor === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(valor)) {
      void this.recordatorios.cambiarHora(valor);
    }
  }

  cambiarLetra(valor: unknown): void {
    if (valor === 'normal' || valor === 'grande' || valor === 'muy-grande') {
      this.tema.cambiarLetra(valor as TamanoLetra);
    }
  }

  cambiarTema(valor: unknown): void {
    if (valor === 'claro' || valor === 'oscuro' || valor === 'sistema') {
      this.tema.cambiar(valor as PreferenciaTema);
    }
  }

  async cerrarSesion(): Promise<void> {
    const a = await this.alerta.create({
      header: 'Cerrar sesión',
      message: '¿Quieres salir de tu cuenta en este dispositivo?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Salir', role: 'confirm', handler: () => this.auth.logout() },
      ],
    });
    await a.present();
  }

  async eliminarCuenta(): Promise<void> {
    const a = await this.alerta.create({
      header: 'Eliminar cuenta',
      message:
        'Se borrarán tu cuenta y todos tus registros de forma permanente. Esta acción no se puede deshacer. Escribe tu contraseña para confirmar.',
      inputs: [{ name: 'password', type: 'password', placeholder: 'Contraseña', attributes: { maxlength: 72 } }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: (valores: { password: string }) => {
            if (!valores.password) {
              this.aviso.error('Escribe tu contraseña para confirmar.');
              return false; // mantiene abierta la alerta
            }
            this.perfil.eliminarCuenta(valores.password).subscribe({
              next: () => {
                this.aviso.exito('Tu cuenta fue eliminada.');
                this.auth.cerrarSesionLocal();
              },
              error: (err: HttpErrorResponse) => {
                const errores = err.error?.errores?.password;
                this.aviso.error(errores?.[0] ?? aplicarErroresApi(this.formDatos, err));
              },
            });
            return true;
          },
        },
      ],
    });
    await a.present();
  }

  private cargarFormulario(u: Usuario): void {
    this.formDatos.reset({ nombre: u.nombre, correo: u.correo, carrera: u.carrera, semestre: u.semestre });
    if (!this.horaDormir.dirty) this.horaDormir.reset(u.hora_dormir ?? '');
  }
}
