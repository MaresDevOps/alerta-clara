import { TIPOS, URGENCIAS, type AnalisisIA, type Confianza, type TipoEmergencia, type Urgencia } from '../tipos';

export const PATRON_MEDICO = /(diagn[oó]stic|medicament|medicina|f[aá]rmaco|pastilla|p[ií]ldora|c[aá]psula|dosis|\d+\s?mg\b|miligramo|aspirina|ibuprofeno|paracetamol|antibi[oó]tic|insulina|inyec|suero|infarto|derrame cerebral|embolia|epilep|diabet|hipogluc|fractura)/i;

export const INSTRUCCIONES_BASE: Record<string, string[]> = {
  incendio: ['Sal del lugar y aléjate del fuego y del humo.','Si hay humo, agáchate y cúbrete la nariz y la boca con un trapo.','No regreses por tus cosas ni uses elevadores.'],
  'médica': ['Quédate con la persona y háblale para ver si responde.','No le des de comer ni de beber.','Despeja el lugar para que la ayuda pueda llegar rápido.'],
  choque: ['Ponte a salvo lejos de los autos y del tráfico.','No muevas a los heridos, salvo que haya fuego o peligro inmediato.','Si es seguro, enciende las intermitentes o avisa a otros conductores.'],
  robo: ['Ponte en un lugar seguro, cerca de otras personas.','No persigas ni enfrentes a quien te robó.','Recuerda cómo era y hacia dónde se fue.'],
  violencia: ['Aléjate y busca un lugar seguro.','No te enfrentes a la persona agresora.','Si puedes, quédate con otras personas y ten tu teléfono a la mano.'],
  otro: ['Aléjate del peligro y ponte a salvo.','Ayuda a otros a alejarse solo si no te pones en riesgo.','Espera la ayuda en un lugar seguro y visible.'],
  gas: ['No prendas ni apagues luces y no uses fuego ni encendedores.','Sal del lugar y avisa a tus vecinos sin tocar timbres.','Espera afuera, lejos de la entrada.'],
};

export function sinAcentos(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function recortar(s: unknown, max: number): string {
  return typeof s === 'string' ? s.trim().slice(0, max) : '';
}

function enteroONull(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return Math.floor(v);
  return null;
}

function booleanoONull(v: unknown): boolean | null {
  return typeof v === 'boolean' ? v : null;
}

function esMedica(s: string): boolean {
  return PATRON_MEDICO.test(s) || PATRON_MEDICO.test(sinAcentos(s.toLowerCase()));
}

export function normalizarAnalisis(
  raw: unknown,
  ctx: { hayAudio: boolean; hayFoto: boolean; origen: AnalisisIA['origen']; modelo: string | null },
): AnalisisIA {
  const r = (raw ?? {}) as Record<string, unknown>;

  const tipoRaw = sinAcentos(recortar(r.tipo, 40).toLowerCase());
  const encontrado = TIPOS.find((t) => sinAcentos(t) === tipoRaw);
  const tipo: TipoEmergencia = encontrado ?? 'otro';

  const urgenciaRaw = sinAcentos(recortar(r.urgencia, 20).toLowerCase());
  let urgencia: Urgencia = (URGENCIAS as readonly string[]).includes(urgenciaRaw)
    ? (urgenciaRaw as Urgencia)
    : 'alta';

  const confRaw = sinAcentos(recortar(r.confianza, 20).toLowerCase());
  const confianza: Confianza = confRaw === 'alta' || confRaw === 'media' || confRaw === 'baja' ? confRaw : 'baja';

  let requiereRevisionHumana = typeof r.requiereRevisionHumana === 'boolean' ? r.requiereRevisionHumana : true;

  let razonUrgencia = recortar(r.razonUrgencia, 160);

  let resumen = recortar(r.resumen, 300);
  let conf = confianza;
  if (!resumen) {
    resumen = 'Reporte recibido; requiere revisión humana.';
    conf = 'baja';
    requiereRevisionHumana = true;
  }

  const dk = (r.datosClave ?? {}) as Record<string, unknown>;
  const otros = Array.isArray(dk.otros)
    ? dk.otros.filter((o): o is string => typeof o === 'string').map((o) => o.trim().slice(0, 80)).filter(Boolean).slice(0, 4)
    : [];
  const datosClave = {
    personasHeridas: enteroONull(dk.personasHeridas),
    armas: booleanoONull(dk.armas),
    fuego: booleanoONull(dk.fuego),
    involucrados: enteroONull(dk.involucrados),
    otros,
  };

  const base = INSTRUCCIONES_BASE[tipo] ?? INSTRUCCIONES_BASE.otro;
  let instrucciones: string[] = [];
  if (Array.isArray(r.instrucciones)) {
    for (const ins of r.instrucciones) {
      if (typeof ins !== 'string') continue;
      const limpia = ins.trim().slice(0, 160);
      if (!limpia || esMedica(limpia)) continue;
      instrucciones.push(limpia);
      if (instrucciones.length >= 3) break;
    }
  }
  for (const b of base) {
    if (instrucciones.length >= 3) break;
    if (!instrucciones.includes(b)) instrucciones.push(b);
  }
  if (instrucciones.length === 0) instrucciones = [...base];

  const transcripcion = ctx.hayAudio ? recortar(r.transcripcion, 4000) || null : null;
  const descripcionFoto = ctx.hayFoto ? recortar(r.descripcionFoto, 300) || null : null;

  if (conf === 'baja' || requiereRevisionHumana) {
    if (urgencia !== 'alta') {
      urgencia = 'alta';
      razonUrgencia = `IA no segura, se eleva a alta: ${razonUrgencia}`.slice(0, 160);
    }
    requiereRevisionHumana = true;
  }

  return {
    tipo,
    urgencia,
    razonUrgencia,
    resumen,
    datosClave,
    instrucciones,
    transcripcion,
    descripcionFoto,
    confianza: conf,
    requiereRevisionHumana,
    origen: ctx.origen,
    modelo: ctx.modelo,
  };
}
