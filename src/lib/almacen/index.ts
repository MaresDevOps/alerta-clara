import { neon } from '@neondatabase/serverless';
import type { Reporte, ReporteResumen } from '../tipos';
import { compararReportes, aResumen } from '../orden';

export interface Almacen {
  listar(): Promise<ReporteResumen[]>;
  obtener(id: string): Promise<Reporte | null>;
  crear(r: Reporte): Promise<void>;
  marcarAtendido(id: string): Promise<Reporte | null>;
  cargarDemo(reportes: Reporte[]): Promise<number>;
  limpiar(): Promise<void>;
}

const LIMITE = 200;

class AlmacenMemoria implements Almacen {
  private mapa: Map<string, Reporte>;
  constructor(mapa: Map<string, Reporte>) {
    this.mapa = mapa;
  }
  async listar(): Promise<ReporteResumen[]> {
    return [...this.mapa.values()].map(aResumen).sort(compararReportes).slice(0, LIMITE);
  }
  async obtener(id: string): Promise<Reporte | null> {
    return this.mapa.get(id) ?? null;
  }
  async crear(r: Reporte): Promise<void> {
    this.mapa.set(r.id, r);
  }
  async marcarAtendido(id: string): Promise<Reporte | null> {
    const r = this.mapa.get(id);
    if (!r) return null;
    r.estado = 'atendido';
    r.atendidoEn = new Date().toISOString();
    return r;
  }
  async cargarDemo(reportes: Reporte[]): Promise<number> {
    for (const [id, r] of this.mapa) if (r.esDemo) this.mapa.delete(id);
    for (const r of reportes) this.mapa.set(r.id, r);
    return reportes.length;
  }
  async limpiar(): Promise<void> {
    this.mapa.clear();
  }
}

type Sql = (texto: string, params?: unknown[]) => Promise<unknown>;

class AlmacenPostgres implements Almacen {
  private sql: Sql;
  private tablaLista: Promise<void> | null = null;
  constructor(sql: Sql) {
    this.sql = sql;
  }
  private tabla(): Promise<void> {
    if (!this.tablaLista) {
      this.tablaLista = this.sql(`CREATE TABLE IF NOT EXISTS reportes (
        id TEXT PRIMARY KEY,
        creado_en TIMESTAMPTZ NOT NULL,
        estado TEXT NOT NULL,
        es_demo BOOLEAN NOT NULL DEFAULT FALSE,
        datos JSONB NOT NULL,
        foto TEXT,
        audio TEXT
      )`).then(() => undefined, (e) => {
        this.tablaLista = null;
        throw e;
      });
    }
    return this.tablaLista;
  }
  private filaAReporte(fila: Record<string, unknown>): Reporte {
    const datos = (typeof fila.datos === 'string' ? JSON.parse(fila.datos) : fila.datos) as Omit<Reporte, 'foto' | 'audio'>;
    return { ...datos, foto: (fila.foto as string | null) ?? null, audio: (fila.audio as string | null) ?? null };
  }
  async listar(): Promise<ReporteResumen[]> {
    await this.tabla();
    const filas = (await this.sql('SELECT datos FROM reportes')) as Array<Record<string, unknown>>;
    const reportes = filas.map((f) => this.filaAReporte({ ...f, foto: null, audio: null }));
    return reportes.map(aResumen).sort(compararReportes).slice(0, LIMITE);
  }
  async obtener(id: string): Promise<Reporte | null> {
    await this.tabla();
    const filas = (await this.sql('SELECT datos, foto, audio FROM reportes WHERE id = $1', [id])) as Array<Record<string, unknown>>;
    return filas.length ? this.filaAReporte(filas[0]) : null;
  }
  async crear(r: Reporte): Promise<void> {
    await this.tabla();
    const { foto, audio, ...datos } = r;
    await this.sql('INSERT INTO reportes (id, creado_en, estado, es_demo, datos, foto, audio) VALUES ($1, $2, $3, $4, $5, $6, $7)', [
      r.id, r.creadoEn, r.estado, r.esDemo, JSON.stringify(datos), foto, audio,
    ]);
  }
  async marcarAtendido(id: string): Promise<Reporte | null> {
    await this.tabla();
    const r = await this.obtener(id);
    if (!r) return null;
    r.estado = 'atendido';
    r.atendidoEn = new Date().toISOString();
    const datos = { ...r } as Partial<Reporte>;
    delete datos.foto;
    delete datos.audio;
    await this.sql('UPDATE reportes SET estado = $2, datos = $3 WHERE id = $1', [id, 'atendido', JSON.stringify(datos)]);
    return r;
  }
  async cargarDemo(reportes: Reporte[]): Promise<number> {
    await this.tabla();
    await this.sql('DELETE FROM reportes WHERE es_demo = TRUE');
    for (const r of reportes) await this.crear(r);
    return reportes.length;
  }
  async limpiar(): Promise<void> {
    await this.tabla();
    await this.sql('DELETE FROM reportes');
  }
}

declare global {
  var __alertaClaraMapa: Map<string, Reporte> | undefined;
}

let almacen: Almacen | null = null;

export function getAlmacen(): Almacen {
  if (almacen) return almacen;
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const sql = neon(url);
    almacen = new AlmacenPostgres((texto, params) => sql.query(texto, params ?? []));
  } else {
    if (!globalThis.__alertaClaraMapa) globalThis.__alertaClaraMapa = new Map();
    almacen = new AlmacenMemoria(globalThis.__alertaClaraMapa);
  }
  return almacen;
}

export function tipoAlmacenamiento(): 'memoria' | 'postgres' {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL ? 'postgres' : 'memoria';
}
