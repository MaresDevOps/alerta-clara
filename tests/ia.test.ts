import { describe, expect, it } from 'vitest';
import { normalizarAnalisis } from '../src/lib/ia/normalizar';
import { analizarRespaldo } from '../src/lib/ia/respaldo';

const ctx = { hayAudio: false, hayFoto: false, origen: 'gemini' as const, modelo: 'gemini-4-hydrogen' };

const crudoBase = {
  tipo: 'robo',
  urgencia: 'baja',
  razonUrgencia: 'Robo terminado, sin heridos.',
  resumen: 'Robo de cartera sin lesionados.',
  datosClave: { personasHeridas: 0, armas: null, fuego: null, involucrados: null, otros: [] },
  instrucciones: ['Ponte a salvo.'],
  transcripcion: null,
  descripcionFoto: null,
  confianza: 'alta',
  requiereRevisionHumana: false,
};

describe('normalizarAnalisis', () => {
  it('eleva a alta cuando la confianza es baja y antepone aviso', () => {
    const a = normalizarAnalisis({ ...crudoBase, confianza: 'baja' }, ctx);
    expect(a.urgencia).toBe('alta');
    expect(a.requiereRevisionHumana).toBe(true);
    expect(a.razonUrgencia.startsWith('IA no segura, se eleva a alta:')).toBe(true);
  });

  it('eleva a alta cuando requiereRevisionHumana es true', () => {
    const a = normalizarAnalisis({ ...crudoBase, requiereRevisionHumana: true }, ctx);
    expect(a.urgencia).toBe('alta');
  });

  it('reemplaza instrucciones con contenido médico y rellena desde la base', () => {
    const a = normalizarAnalisis(
      { ...crudoBase, tipo: 'médica', instrucciones: ['Dale una aspirina de 500 mg.', 'Quédate con la persona.'] },
      ctx,
    );
    expect(a.instrucciones.some((i) => /aspirina|mg/i.test(i))).toBe(false);
    expect(a.instrucciones.length).toBeGreaterThanOrEqual(1);
    expect(a.instrucciones.length).toBeLessThanOrEqual(3);
    expect(a.instrucciones).toContain('Quédate con la persona.');
  });

  it('mantiene "Aléjate del derrame de gasolina" y sigue quitando "Dale una aspirina de 500 mg"', () => {
    const a = normalizarAnalisis(
      { ...crudoBase, instrucciones: ['Aléjate del derrame de gasolina.', 'Dale una aspirina de 500 mg.'] },
      ctx,
    );
    expect(a.instrucciones).toContain('Aléjate del derrame de gasolina.');
    expect(a.instrucciones.some((i) => /aspirina|500\s?mg/i.test(i))).toBe(false);
  });

  it('devuelve máximo 3 instrucciones', () => {
    const a = normalizarAnalisis(
      { ...crudoBase, instrucciones: ['A.', 'B.', 'C.', 'D.', 'E.'] },
      ctx,
    );
    expect(a.instrucciones.length).toBeLessThanOrEqual(3);
  });

  it('normaliza "medica" sin acento a tipo médica', () => {
    const a = normalizarAnalisis({ ...crudoBase, tipo: 'Medica' }, ctx);
    expect(a.tipo).toBe('médica');
  });

  it('resumen vacío fuerza revisión humana', () => {
    const a = normalizarAnalisis({ ...crudoBase, resumen: '  ' }, ctx);
    expect(a.requiereRevisionHumana).toBe(true);
    expect(a.urgencia).toBe('alta');
    expect(a.resumen).toBe('Reporte recibido; requiere revisión humana.');
  });

  it('tipo desconocido cae en otro; urgencia inválida cae en alta', () => {
    const a = normalizarAnalisis({ ...crudoBase, tipo: 'ovni', urgencia: 'superalta' }, ctx);
    expect(a.tipo).toBe('otro');
    expect(a.urgencia).toBe('alta');
  });
});

describe('analizarRespaldo', () => {
  it('detecta fuga de gas como tipo otro con instrucciones de gas', () => {
    const a = analizarRespaldo('Huele a gas en el edificio y nadie contesta', { hayAudio: false, hayFoto: false });
    expect(a.tipo).toBe('otro');
    expect(a.origen).toBe('respaldo');
    expect(a.urgencia).toBe('alta');
    expect(a.requiereRevisionHumana).toBe(true);
    expect(a.datosClave.otros).toContain('Olor a gas');
    expect(a.instrucciones[0]).toContain('No prendas ni apagues luces');
  });

  it('detecta incendio con acentos y marca fuego', () => {
    const a = analizarRespaldo('Se está quemando la cocina, hay mucho humo y llamas', { hayAudio: false, hayFoto: false });
    expect(a.tipo).toBe('incendio');
    expect(a.datosClave.fuego).toBe(true);
    expect(a.urgencia).toBe('alta');
  });

  it('sin texto ni adjuntos produce resumen de revisión', () => {
    const a = analizarRespaldo(null, { hayAudio: true, hayFoto: false });
    expect(a.resumen).toContain('requiere revisión humana');
    expect(a.tipo).toBe('otro');
  });
});

import { textoParaVoz } from '../src/lib/ia/voz';

describe('textoParaVoz', () => {
  it('una instrucción', () => {
    const t = textoParaVoz(['Sal del lugar.']);
    expect(t).toBe('Tu reporte fue enviado. Mientras llega la ayuda: Uno: Sal del lugar. Mantén tu teléfono a la mano.');
  });

  it('tres instrucciones con numerales y sin punto doble', () => {
    const t = textoParaVoz(['Ponte a salvo', 'No regreses.', 'Espera la ayuda']);
    expect(t).toContain('Uno: Ponte a salvo. Dos: No regreses. Tres: Espera la ayuda.');
    expect(t).not.toContain('..');
    expect(t.startsWith('Tu reporte fue enviado.')).toBe(true);
    expect(t.endsWith('Mantén tu teléfono a la mano.')).toBe(true);
  });

  it('ignora instrucciones extra (máx. 3)', () => {
    const t = textoParaVoz(['A', 'B', 'C', 'D']);
    expect(t).toContain('Tres: C.');
    expect(t).not.toContain('Cuatro');
  });
});
