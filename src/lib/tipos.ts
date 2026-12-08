export const TIPOS = ['incendio','médica','choque','robo','violencia','otro'] as const;
export type TipoEmergencia = typeof TIPOS[number];
export const URGENCIAS = ['alta','media','baja'] as const;
export type Urgencia = typeof URGENCIAS[number];
export type Confianza = 'alta'|'media'|'baja';
export interface DatosClave { personasHeridas: number|null; armas: boolean|null; fuego: boolean|null; involucrados: number|null; otros: string[] }
export interface AnalisisIA { tipo: TipoEmergencia; urgencia: Urgencia; razonUrgencia: string; resumen: string; datosClave: DatosClave; instrucciones: string[]; transcripcion: string|null; descripcionFoto: string|null; confianza: Confianza; requiereRevisionHumana: boolean; origen: 'gemini'|'respaldo'|'demo'; modelo: string|null }
export interface Ubicacion { lat: number|null; lng: number|null; precisionM: number|null; direccion: string|null; fuente: 'gps'|'manual'|'geocodificada'|'ninguna' }
export interface Reporte { id: string; folio: string; creadoEn: string; estado: 'pendiente'|'atendido'; atendidoEn: string|null; ubicacion: Ubicacion; texto: string|null; foto: string|null; audio: string|null; analisis: AnalisisIA; esDemo: boolean }
export type ReporteResumen = Omit<Reporte,'foto'|'audio'> & { tieneFoto: boolean; tieneAudio: boolean };
