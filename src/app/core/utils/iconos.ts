import { addIcons } from 'ionicons';
import {
  briefcaseOutline,
  compassOutline,
  createOutline,
  documentTextOutline,
  ellipseOutline,
  fitnessOutline,
  heartOutline,
  homeOutline,
  moonOutline,
  peopleOutline,
  walletOutline,
} from 'ionicons/icons';

/**
 * Íconos del catálogo de factores (columna `icono` de la tabla `factores`).
 * Si se agrega un factor nuevo en la BD, su ícono debe registrarse aquí.
 */
export function registrarIconosFactores(): void {
  addIcons({
    'document-text-outline': documentTextOutline,
    'create-outline': createOutline,
    'moon-outline': moonOutline,
    'wallet-outline': walletOutline,
    'home-outline': homeOutline,
    'heart-outline': heartOutline,
    'people-outline': peopleOutline,
    'fitness-outline': fitnessOutline,
    'briefcase-outline': briefcaseOutline,
    'compass-outline': compassOutline,
    'ellipse-outline': ellipseOutline,
  });
}
