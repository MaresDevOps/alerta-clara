import type { AnalisisIA, TipoEmergencia } from '../tipos';
import { INSTRUCCIONES_BASE, sinAcentos } from './normalizar';

const PATRONES: Array<{ tipo: TipoEmergencia | 'gas'; re: RegExp }> = [
  { tipo: 'incendio', re: /(fuego|incendi|humo|quema|llamas|flamas)/ },
  { tipo: 'gas', re: /(gas\b|fuga de gas|huele a gas|olor a gas)/ },
  { tipo: 'choque', re: /(choque|chocaron|choco|atropell|accidente|volcad|carambola)/ },
  { tipo: 'robo', re: /(robo|robaron|roban|asalt|ratero|carterista|me quitaron)/ },
  { tipo: 'violencia', re: /(golpe|pelea|pegando|arma|pistola|cuchillo|navaja|disparo|balazo|amenaz|violen|agred|secuestr)/ },
  { tipo: 'médica', re: /(desmay|inconscien|no respira|convuls|infarto|dolor|sangr|herid|mareo|parto|ataque)/ },
];

const PATRON_ARMAS = /(arma|pistola|cuchillo|navaja|machete|disparo|balazo)/;

export function analizarRespaldo(
  texto: string | null,
  ctx: { hayAudio: boolean; hayFoto: boolean },
): AnalisisIA {
  const t = sinAcentos((texto ?? '').toLowerCase());
  let tipo: TipoEmergencia = 'otro';
  let esGas = false;
  for (const p of PATRONES) {
    if (p.re.test(t)) {
      if (p.tipo === 'gas') {
        tipo = 'otro';
        esGas = true;
      } else {
        tipo = p.tipo;
      }
      break;
    }
  }

  const otros: string[] = esGas ? ['Olor a gas'] : [];
  const resumen = texto && texto.trim()
    ? `Sin análisis de IA. Texto: "${texto.trim().slice(0, 140)}"`
    : ctx.hayAudio || ctx.hayFoto
      ? 'Sin análisis de IA. Reporte con audio y/o foto: requiere revisión humana.'
      : 'Sin análisis de IA. Reporte vacío: requiere revisión humana.';

  return {
    tipo,
    urgencia: 'alta',
    razonUrgencia: 'Análisis automático no disponible: requiere revisión humana.',
    resumen,
    datosClave: {
      personasHeridas: null,
      armas: PATRON_ARMAS.test(t) ? true : null,
      fuego: tipo === 'incendio' ? true : null,
      involucrados: null,
      otros,
    },
    instrucciones: [...(esGas ? INSTRUCCIONES_BASE.gas : (INSTRUCCIONES_BASE[tipo] ?? INSTRUCCIONES_BASE.otro))],
    transcripcion: null,
    descripcionFoto: null,
    confianza: 'baja',
    requiereRevisionHumana: true,
    origen: 'respaldo',
    modelo: null,
  };
}
