import type { ReporteResumen, Urgencia } from './tipos';

const PESO: Record<Urgencia, number> = { alta: 0, media: 1, baja: 2 };

export function compararReportes(a: ReporteResumen, b: ReporteResumen): number {
  if (a.estado !== b.estado) return a.estado === 'pendiente' ? -1 : 1;
  if (a.estado === 'pendiente') {
    const d = PESO[a.analisis.urgencia] - PESO[b.analisis.urgencia];
    if (d !== 0) return d;
    return b.creadoEn.localeCompare(a.creadoEn);
  }
  return (b.atendidoEn ?? '').localeCompare(a.atendidoEn ?? '');
}

export function aResumen(r: import('./tipos').Reporte): ReporteResumen {
  const { foto, audio, ...resto } = r;
  return { ...resto, tieneFoto: foto !== null, tieneAudio: audio !== null };
}
