import type { AnalisisIA, Reporte, Ubicacion } from './tipos';
import { INSTRUCCIONES_BASE } from './ia/normalizar';

function folio(): string {
  const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let f = '';
  for (let i = 0; i < 4; i++) f += c[Math.floor(Math.random() * c.length)];
  return `AC-${f}`;
}

function analisis(parcial: Omit<AnalisisIA, 'origen' | 'modelo'>): AnalisisIA {
  return { ...parcial, origen: 'demo', modelo: null };
}

function reporte(minutosAtras: number, ubicacion: Ubicacion, texto: string | null, a: AnalisisIA): Reporte {
  return {
    id: crypto.randomUUID(),
    folio: folio(),
    creadoEn: new Date(Date.now() - minutosAtras * 60_000).toISOString(),
    estado: 'pendiente',
    atendidoEn: null,
    ubicacion,
    texto,
    foto: null,
    audio: null,
    analisis: a,
    esDemo: true,
  };
}

export function reportesDemo(): Reporte[] {
  return [
    reporte(3,
      { lat: 19.3710, lng: -99.1430, precisionM: 18, direccion: 'Calle Robles 45, Col. Portales Norte, Benito Juárez, CDMX', fuente: 'gps' },
      null,
      analisis({
        tipo: 'incendio',
        urgencia: 'alta',
        razonUrgencia: 'Humo activo en segundo piso con posible persona adentro.',
        resumen: 'Sale humo de una ventana del segundo piso de una casa en Portales Norte. La vecina cree que la señora que vive ahí sigue adentro.',
        datosClave: { personasHeridas: null, armas: null, fuego: true, involucrados: 1, otros: ['Posible persona dentro de la casa', 'Humo visible desde la calle'] },
        instrucciones: [...INSTRUCCIONES_BASE.incendio],
        transcripcion: 'Ay, se está quemando la casa de la señora de enfrente, sale mucho humo de la ventana de arriba y creo que ella no ha salido, está en Portales Norte, apuren por favor.',
        descripcionFoto: null,
        confianza: 'alta',
        requiereRevisionHumana: false,
      })),
    reporte(8,
      { lat: 19.3980, lng: -99.1560, precisionM: 25, direccion: 'Av. Universidad 812, Narvarte Poniente, Benito Juárez, CDMX', fuente: 'gps' },
      'Huele muy fuerte a gas en el pasillo del edificio, parece que viene del departamento 3 y nadie contesta. Lleva como media hora el olor.',
      analisis({
        tipo: 'otro',
        urgencia: 'alta',
        razonUrgencia: 'Olor fuerte a gas en edificio habitado, riesgo inmediato.',
        resumen: 'Olor fuerte a gas en el pasillo de un edificio en Narvarte Poniente, aparentemente del departamento 3, donde nadie responde.',
        datosClave: { personasHeridas: null, armas: null, fuego: null, involucrados: null, otros: ['Olor a gas', 'Departamento 3 no responde', 'Olor presente unos 30 minutos'] },
        instrucciones: [...INSTRUCCIONES_BASE.gas],
        transcripcion: null,
        descripcionFoto: null,
        confianza: 'alta',
        requiereRevisionHumana: false,
      })),
    reporte(14,
      { lat: 19.4118, lng: -99.1705, precisionM: 12, direccion: 'Parque México, Col. Condesa, Cuauhtémoc, CDMX', fuente: 'gps' },
      'Hay un señor como de 70 años que se desmayó en una banca del Parque México. Sí respira pero no responde cuando le hablamos.',
      analisis({
        tipo: 'médica',
        urgencia: 'alta',
        razonUrgencia: 'Persona inconsciente, respira pero no responde.',
        resumen: 'Hombre de aproximadamente 70 años inconsciente en una banca del Parque México. Respira pero no responde a estímulos verbales.',
        datosClave: { personasHeridas: 1, armas: null, fuego: null, involucrados: 1, otros: ['Adulto mayor, unos 70 años', 'Respira pero no responde'] },
        instrucciones: [...INSTRUCCIONES_BASE['médica']],
        transcripcion: null,
        descripcionFoto: null,
        confianza: 'alta',
        requiereRevisionHumana: false,
      })),
    reporte(19,
      { lat: 19.3735, lng: -99.1785, precisionM: 30, direccion: 'Insurgentes Sur y Félix Cuevas, Col. Del Valle, Benito Juárez, CDMX', fuente: 'gps' },
      'Un taxi se chocó contra un coche en Insurgentes y Félix Cuevas. Hay dos personas con golpes, están conscientes, a una le sangra un poco la frente.',
      analisis({
        tipo: 'choque',
        urgencia: 'media',
        razonUrgencia: 'Dos lesionados leves, conscientes, sin peligro inmediato.',
        resumen: 'Choque entre un taxi y un auto particular en Insurgentes Sur y Félix Cuevas. Dos personas con golpes, conscientes; una sangra levemente de la frente.',
        datosClave: { personasHeridas: 2, armas: null, fuego: null, involucrados: 2, otros: ['Heridos conscientes', 'Sangrado leve en frente'] },
        instrucciones: [...INSTRUCCIONES_BASE.choque],
        transcripcion: null,
        descripcionFoto: null,
        confianza: 'alta',
        requiereRevisionHumana: false,
      })),
    reporte(24,
      { lat: 19.4253, lng: -99.1330, precisionM: 40, direccion: 'Metro Pino Suárez, Líneas 1 y 2, Cuauhtémoc, CDMX', fuente: 'gps' },
      'Me acaban de robar la cartera en el Metro Pino Suárez, fue hace como 10 minutos. El ratero ya se fue, estoy bien, no me hizo nada.',
      analisis({
        tipo: 'robo',
        urgencia: 'baja',
        razonUrgencia: 'Robo concluido sin heridos, agresor ya huyó.',
        resumen: 'Robo de cartera en Metro Pino Suárez ocurrido unos 10 minutos atrás. El agresor huyó; la víctima está ilesa.',
        datosClave: { personasHeridas: 0, armas: null, fuego: null, involucrados: null, otros: ['Agresor huyó', 'Sin heridos'] },
        instrucciones: [...INSTRUCCIONES_BASE.robo],
        transcripcion: null,
        descripcionFoto: null,
        confianza: 'alta',
        requiereRevisionHumana: false,
      })),
  ];
}
