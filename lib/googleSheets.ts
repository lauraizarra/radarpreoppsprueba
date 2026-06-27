
import sample from "../data/sample.json";

export type Seller = {
  region: string;
  seller: string;
  cumplimientoQ: number;
  clasificacion: string;
  accion: string;
  preoppsRequeridas: number;
  estrategiaRequerida: string;
};

export type PreOpp = {
  id: string;
  region: string;
  vendedor: string;
  semanaId: string;
  semanaLabel: string;
  cumplimientoQ: number;
  clasificacionQ: string;
  cuenta: string;
  pais: string;
  industria: string;
  producto: string;
  propensity: string;
  senal: string;
  etapa: string;
  estado: string;
  montoEstimado: number;
  montoAnterior: number;
  variacion: number;
  ultimaActividad: string;
  diasSinActividad: number;
  motivoDescarte: string;
  productOwner: string;
  cuentaActiva: number;
  reemplazoRequerido: string;
};

function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && inQuotes && next === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") i++;
      row.push(cell);
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (cell.length || row.length) {
    row.push(cell);
    if (row.some((value) => value.trim() !== "")) rows.push(row);
  }
  return rows;
}

function normalizeHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function toNumber(value: any): number {
  if (typeof value === "number") return value;
  if (!value) return 0;
  const cleaned = String(value).replace(/[$,%\s]/g, "").replace(/,/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

async function fetchCSV(url?: string): Promise<Record<string, string>[]> {
  if (!url || url.includes("PEGAR_AQUI")) return [];
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) throw new Error(`No se pudo leer CSV: ${res.status}`);
  const text = await res.text();
  const rows = parseCSV(text);
  const headers = rows[0].map(normalizeHeader);
  return rows.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""])));
}

export async function loadData() {
  try {
    const [preRows, sellerRows] = await Promise.all([
      fetchCSV(process.env.NEXT_PUBLIC_PREOPPS_CSV_URL),
      fetchCSV(process.env.NEXT_PUBLIC_SELLERS_CSV_URL),
    ]);

    if (!preRows.length || !sellerRows.length) throw new Error("CSV incompleto");

    const sellers: Seller[] = sellerRows.map((r) => ({
      region: r.region,
      seller: r.vendedor,
      cumplimientoQ: toNumber(r.cumplimiento_q),
      clasificacion: r.clasificacion,
      accion: r.accion,
      preoppsRequeridas: toNumber(r.preopps_requeridas),
      estrategiaRequerida: r.estrategia_requerida,
    }));

    const preopps: PreOpp[] = preRows.map((r) => ({
      id: r.id_preopp,
      region: r.region,
      vendedor: r.vendedor,
      semanaId: r.semana_id || r.semana,
      semanaLabel: r.semana_label || r.semana || r.semana_id,
      cumplimientoQ: toNumber(r.cumplimiento_q),
      clasificacionQ: r.clasificacion_q,
      cuenta: r.cuenta,
      pais: r.pais,
      industria: r.industria,
      producto: r.producto_preopp,
      propensity: r.propensity,
      senal: r.senal_de_necesidad,
      etapa: r.etapa_preopp,
      estado: r.estado_dashboard,
      montoEstimado: toNumber(r.monto_estimado),
      montoAnterior: toNumber(r.monto_semana_anterior),
      variacion: toNumber(r.variacion_monto),
      ultimaActividad: r.ultima_actividad,
      diasSinActividad: toNumber(r.dias_sin_actividad),
      motivoDescarte: r.motivo_de_descarte,
      productOwner: r.product_owner,
      cuentaActiva: toNumber(r.cuenta_como_activa),
      reemplazoRequerido: r.reemplazo_requerido,
    }));

    return { sellers, preopps, source: "Google Sheets CSV" };
  } catch (error) {
    const sellers: Seller[] = (sample as any).sellers.map((s: any) => ({
      region: s.region,
      seller: s.seller,
      cumplimientoQ: s.cumplimientoQ,
      clasificacion: s.clasificacion,
      accion: s.accion,
      preoppsRequeridas: s.preoppsRequeridas,
      estrategiaRequerida: s.estrategiaRequerida,
    }));

    const preopps: PreOpp[] = (sample as any).preopps.map((p: any) => ({
      id: p.ID_PreOpp,
      region: p.Region,
      vendedor: p.Vendedor,
      semanaId: p.Semana_ID || p.Semana || "2025-W21",
      semanaLabel: p.Semana_Label || p.Semana || "12–18 may 2025",
      cumplimientoQ: Number(p.Cumplimiento_Q),
      clasificacionQ: p.Clasificacion_Q,
      cuenta: p.Cuenta,
      pais: p.Pais,
      industria: p.Industria,
      producto: p.Producto_PreOpp,
      propensity: p.Propensity,
      senal: p.Senal_de_necesidad,
      etapa: p.Etapa_PreOpp,
      estado: p.Estado_dashboard,
      montoEstimado: Number(p.Monto_estimado),
      montoAnterior: Number(p.Monto_semana_anterior),
      variacion: Number(p.Variacion_monto),
      ultimaActividad: p.Ultima_actividad ?? p["Última_actividad"] ?? "",
      diasSinActividad: Number(p.Dias_sin_actividad),
      motivoDescarte: p.Motivo_de_descarte,
      productOwner: p.Product_Owner,
      cuentaActiva: Number(p.Cuenta_como_activa),
      reemplazoRequerido: p.Reemplazo_requerido,
    }));

    return { sellers, preopps, source: "Data local de ejemplo" };
  }
}
