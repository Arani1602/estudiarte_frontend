import { Injectable } from '@angular/core';

const COLORES = ['#6e9b74', '#b5cda8', '#f4c9a8', '#e3a857', '#ddebd3', '#f2a7b8', '#8fb8de'];

interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  giro: number;
  vGiro: number;
  ancho: number;
  alto: number;
  color: string;
  redonda: boolean;
}

/**
 * Celebraciones: confeti en los colores de la app y una vibración corta.
 * Se dibuja en un canvas temporal; si el usuario pidió reducir el movimiento, solo vibra.
 */
@Injectable({ providedIn: 'root' })
export class CelebracionService {
  private activo = false;

  /** @param intensidad 'pequena' para logros cotidianos, 'grande' para hitos. */
  celebrar(intensidad: 'pequena' | 'grande' = 'pequena'): void {
    navigator.vibrate?.(intensidad === 'grande' ? [30, 60, 30] : 25);

    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducido || this.activo) return;
    this.lanzarConfeti(intensidad === 'grande' ? 140 : 70);
  }

  private lanzarConfeti(cantidad: number): void {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {
      position: 'fixed',
      inset: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
      zIndex: '99999',
    });
    document.body.appendChild(canvas);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ancho = window.innerWidth;
    const alto = window.innerHeight;
    canvas.width = ancho * dpr;
    canvas.height = alto * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    // Dos cañones desde las esquinas inferiores
    const particulas: Particula[] = Array.from({ length: cantidad }, (_, i) => {
      const izquierda = i % 2 === 0;
      const angulo = (izquierda ? -60 : -120) + (Math.random() * 30 - 15);
      const rad = (angulo * Math.PI) / 180;
      const velocidad = 9 + Math.random() * 7;
      return {
        x: izquierda ? 0 : ancho,
        y: alto * 0.85,
        vx: Math.cos(rad) * velocidad,
        vy: Math.sin(rad) * velocidad,
        giro: Math.random() * Math.PI,
        vGiro: (Math.random() - 0.5) * 0.3,
        ancho: 6 + Math.random() * 6,
        alto: 8 + Math.random() * 8,
        color: COLORES[Math.floor(Math.random() * COLORES.length)],
        redonda: Math.random() < 0.3,
      };
    });

    this.activo = true;
    const inicio = performance.now();
    const duracion = 2400;

    const cuadro = (ahora: number) => {
      const t = ahora - inicio;
      ctx.clearRect(0, 0, ancho, alto);
      ctx.globalAlpha = t > duracion - 600 ? Math.max(0, (duracion - t) / 600) : 1;

      for (const p of particulas) {
        p.vy += 0.28; // gravedad
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.giro += p.vGiro;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.giro);
        ctx.fillStyle = p.color;
        if (p.redonda) {
          ctx.beginPath();
          ctx.arc(0, 0, p.ancho / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.ancho / 2, -p.alto / 2, p.ancho, p.alto * Math.abs(Math.cos(p.giro)));
        }
        ctx.restore();
      }

      if (t < duracion) {
        requestAnimationFrame(cuadro);
      } else {
        canvas.remove();
        this.activo = false;
      }
    };
    requestAnimationFrame(cuadro);
  }
}
