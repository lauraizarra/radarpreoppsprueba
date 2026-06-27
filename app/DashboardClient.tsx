"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { PreOpp, Seller } from "../lib/googleSheets";

const PIPELINE_VALUE_PER_PREOPP = 100000;

type View = "overview" | "vendedores" | "preopps" | "productos" | "alertas" | "configuracion";

type Props = {
  sellers: Seller[];
  preopps: PreOpp[];
  source: string;
  view?: View;
};

type Tone = "blue" | "amber" | "green" | "teal" | "gray" | "red" | "purple";

function currency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function percent(value: number) {
  return `${Math.round((value || 0) * 100)}%`;
}

function unique(values: string[]) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b, "es"));
}

function getExecutiveState(preopp: PreOpp) {
  if (preopp.etapa === "Identificada") return "Propuestas";
  if (["Validada por owner", "Interés detectado", "Con monto estimado"].includes(preopp.etapa)) return "Activas";
  if (preopp.etapa === "Convertida a Prospect") return "Convertidas";
  if (preopp.etapa === "Descartada") return "Descartadas";
  return preopp.estado || "Sin clasificar";
}

function countsAsActive(preopp: PreOpp) {
  return ["Identificada", "Validada por owner", "Interés detectado", "Con monto estimado"].includes(preopp.etapa);
}

function getAlert(preopp: PreOpp) {
  if (preopp.etapa === "Descartada" && !preopp.motivoDescarte) return "Descartada sin motivo";
  if (preopp.reemplazoRequerido === "Sí") return "Reemplazo requerido";
  if (countsAsActive(preopp) && preopp.diasSinActividad >= 14) return "Sin actividad 14+ días";
  if (countsAsActive(preopp) && preopp.diasSinActividad >= 7) return "Sin actividad 7+ días";
  if (preopp.etapa === "Convertida a Prospect") return "Convertida a Prospect";
  return "OK";
}

function getStageTone(stage: string): Tone {
  if (stage === "Descartada") return "gray";
  if (stage === "Convertida a Prospect") return "green";
  if (stage === "Con monto estimado") return "teal";
  if (stage === "Interés detectado") return "blue";
  if (stage === "Validada por owner") return "green";
  return "amber";
}

function getStateTone(state: string): Tone {
  if (state === "Propuestas") return "blue";
  if (state === "Activas") return "green";
  if (state === "Convertidas") return "teal";
  if (state === "Descartadas") return "gray";
  return "blue";
}

function getSellerCoverage(sellers: Seller[], preopps: PreOpp[]) {
  return sellers.map((seller) => {
    const owned = preopps.filter((p) => p.vendedor === seller.seller);
    const active = owned.filter(countsAsActive).length;
    const descartadas = owned.filter((p) => getExecutiveState(p) === "Descartadas").length;
    const convertidas = owned.filter((p) => getExecutiveState(p) === "Convertidas").length;
    const propuestas = owned.filter((p) => getExecutiveState(p) === "Propuestas").length;
    const conMonto = owned.filter((p) => p.etapa === "Con monto estimado").length;
    const brecha = seller.preoppsRequeridas ? Math.max(5 - active, 0) : 0;
    const estado = seller.preoppsRequeridas === 0
      ? "No obligatorio"
      : active >= 5
        ? "Cobertura completa"
        : active === 0
          ? "Sin ejecución"
          : "Cobertura incompleta";
    return { ...seller, active, descartadas, convertidas, propuestas, conMonto, brecha, estado, owned };
  });
}

function KpiCard({ emoji, label, value, hint, tone = "blue", featured = false }: { emoji: string; label: string; value: string | number; hint: string; tone?: Tone; featured?: boolean }) {
  return (
    <article className={`kpi kpi-${tone} ${featured ? "featured" : ""}`}>
      <div className="kpi-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{hint}</small>
      </div>
      <div className="kpi-emoji" aria-hidden="true">{emoji}</div>
    </article>
  );
}

function Pill({ children, tone = "blue" }: { children: React.ReactNode; tone?: Tone }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

function StagePill({ stage }: { stage: string }) {
  return <Pill tone={getStageTone(stage)}>{stage}</Pill>;
}

function StatePill({ state }: { state: string }) {
  return <Pill tone={getStateTone(state)}>{state}</Pill>;
}

const navItems: { id: View; label: string; href: string; icon: string }[] = [
  { id: "overview", label: "Overview", href: "/", icon: "▦" },
  { id: "vendedores", label: "Vendedores", href: "/vendedores", icon: "👤" },
  { id: "preopps", label: "Pre-oportunidades", href: "/preopps", icon: "📋" },
  { id: "productos", label: "Productos", href: "/productos", icon: "📦" },
  { id: "alertas", label: "Alertas", href: "/alertas", icon: "🔔" },
  { id: "configuracion", label: "Configuración", href: "/configuracion", icon: "⚙️" },
];

const titles: Record<View, { title: string; description: string }> = {
  overview: {
    title: "Overview",
    description: "Vista general del monitoreo semanal de pre-oportunidades.",
  },
  vendedores: {
    title: "Vendedores",
    description: "Cobertura por vendedor, brecha contra meta y avance de gestión.",
  },
  preopps: {
    title: "Pre-oportunidades",
    description: "Listado operativo con etapa, producto, estado y alertas.",
  },
  productos: {
    title: "Productos",
    description: "Desempeño por solución foco y matriz de match cuenta-producto.",
  },
  alertas: {
    title: "Alertas",
    description: "Brechas, reemplazos requeridos y riesgos de seguimiento.",
  },
  configuracion: {
    title: "Configuración",
    description: "Modelo operativo, reglas del programa y criterios de gobierno.",
  },
};

export default function DashboardClient({ sellers, preopps, source, view = "overview" }: Props) {
  const pathname = usePathname();
  const [selectedSeller, setSelectedSeller] = useState("Todos");
  const [selectedRegion, setSelectedRegion] = useState("Todas");
  const [selectedState, setSelectedState] = useState("Todos");
  const [selectedProduct, setSelectedProduct] = useState("Todos");
  const [selectedWeek, setSelectedWeek] = useState("Todas");

  const regionOptions = useMemo(() => ["Todas", ...unique([...preopps.map((p) => p.region), ...sellers.map((s) => s.region)])], [preopps, sellers]);
  const weekOptions = useMemo(() => ["Todas", ...unique(preopps.map((p) => p.semanaLabel || p.semanaId))], [preopps]);
  const sellerOptions = useMemo(() => {
    const sellersFromSellerTable = sellers
      .filter((seller) => selectedRegion === "Todas" || seller.region === selectedRegion)
      .filter((seller) => selectedWeek === "Todas" || preopps.some((preopp) => preopp.vendedor === seller.seller && (preopp.semanaLabel === selectedWeek || preopp.semanaId === selectedWeek)))
      .map((seller) => seller.seller);
    const sellersFromPreopps = preopps
      .filter((preopp) => selectedRegion === "Todas" || preopp.region === selectedRegion)
      .filter((preopp) => selectedWeek === "Todas" || preopp.semanaLabel === selectedWeek || preopp.semanaId === selectedWeek)
      .map((preopp) => preopp.vendedor);
    return ["Todos", ...unique([...sellersFromSellerTable, ...sellersFromPreopps])];
  }, [preopps, selectedRegion, selectedWeek, sellers]);
  const stateOptions = ["Todos", "Propuestas", "Activas", "Convertidas", "Descartadas"];
  const productOptions = useMemo(() => ["Todos", ...unique(preopps
    .filter((p) => selectedRegion === "Todas" || p.region === selectedRegion)
    .filter((p) => selectedWeek === "Todas" || p.semanaLabel === selectedWeek || p.semanaId === selectedWeek)
    .filter((p) => selectedSeller === "Todos" || p.vendedor === selectedSeller)
    .map((p) => p.producto))], [preopps, selectedRegion, selectedWeek, selectedSeller]);

  useEffect(() => {
    if (selectedWeek !== "Todas" && !weekOptions.includes(selectedWeek)) {
      setSelectedWeek("Todas");
    }
  }, [selectedWeek, weekOptions]);

  useEffect(() => {
    if (selectedSeller !== "Todos" && !sellerOptions.includes(selectedSeller)) {
      setSelectedSeller("Todos");
    }
  }, [selectedSeller, sellerOptions]);

  useEffect(() => {
    if (selectedProduct !== "Todos" && !productOptions.includes(selectedProduct)) {
      setSelectedProduct("Todos");
    }
  }, [selectedProduct, productOptions]);

  const filteredPreopps = useMemo(() => preopps.filter((p) => {
    if (selectedSeller !== "Todos" && p.vendedor !== selectedSeller) return false;
    if (selectedRegion !== "Todas" && p.region !== selectedRegion) return false;
    if (selectedWeek !== "Todas" && p.semanaLabel !== selectedWeek && p.semanaId !== selectedWeek) return false;
    if (selectedState !== "Todos" && getExecutiveState(p) !== selectedState) return false;
    if (selectedProduct !== "Todos" && p.producto !== selectedProduct) return false;
    return true;
  }), [preopps, selectedSeller, selectedRegion, selectedWeek, selectedState, selectedProduct]);

  const visibleSellers = useMemo(() => sellers.filter((seller) => {
    if (selectedRegion !== "Todas" && seller.region !== selectedRegion) return false;
    if (selectedSeller !== "Todos" && seller.seller !== selectedSeller) return false;
    if (selectedWeek !== "Todas" && !preopps.some((preopp) => preopp.vendedor === seller.seller && (preopp.semanaLabel === selectedWeek || preopp.semanaId === selectedWeek))) return false;
    return true;
  }), [preopps, selectedRegion, selectedSeller, selectedWeek, sellers]);

  const coverage = useMemo(() => getSellerCoverage(visibleSellers, filteredPreopps), [visibleSellers, filteredPreopps]);
  const requiredSellers = visibleSellers.filter((s) => s.cumplimientoQ < 1);
  const critical = visibleSellers.filter((s) => s.cumplimientoQ < 0.5);

  const propuestas = filteredPreopps.filter((p) => getExecutiveState(p) === "Propuestas").length;
  const active = filteredPreopps.filter((p) => getExecutiveState(p) === "Activas").length;
  const convertidas = filteredPreopps.filter((p) => getExecutiveState(p) === "Convertidas").length;
  const descartadas = filteredPreopps.filter((p) => getExecutiveState(p) === "Descartadas").length;
  const pipeline = filteredPreopps.length * PIPELINE_VALUE_PER_PREOPP;
  const sinActividad7 = filteredPreopps.filter((p) => countsAsActive(p) && p.diasSinActividad >= 7).length;
  const sinActividad14 = filteredPreopps.filter((p) => countsAsActive(p) && p.diasSinActividad >= 14).length;
  const conMontoNuevo = filteredPreopps.filter((p) => p.variacion > 0 || p.etapa === "Con monto estimado").length;
  const gaps = coverage.filter((s) => s.brecha > 0 && s.preoppsRequeridas > 0);
  const productNames = unique(filteredPreopps.map((p) => p.producto));
  const currentTitle = titles[view];
  const subtitle = selectedSeller === "Todos" ? "Totales generales" : `Subtotal de ${selectedSeller}`;

  function clearFilters() {
    setSelectedWeek("Todas");
    setSelectedSeller("Todos");
    setSelectedRegion("Todas");
    setSelectedState("Todos");
    setSelectedProduct("Todos");
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">◎</div>
          <div>
            <strong>PreOpp Radar</strong>
            <span>Monitoreo semanal de<br />pre-oportunidades</span>
          </div>
        </div>

        <nav className="nav" aria-label="Navegación principal">
          {navItems.map((item) => {
            const activeLink = pathname === item.href || (item.href === "/" && pathname === "/");
            return (
              <Link key={item.id} href={item.href} className={activeLink ? "active" : ""}>
                <span>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <span>Última actualización</span>
          <strong>17 may 2025 · 08:45 a. m.</strong>
          <small>Frecuencia: Semanal</small>
          <small>Fuente: {source}</small>
        </div>
      </aside>

      <section className="workspace">
        <header className="page-header">
          <div>
            <h1>{currentTitle.title}</h1>
            <p>{currentTitle.description}</p>
          </div>
          <button className="ghost-button" onClick={clearFilters}>Limpiar filtros</button>
        </header>

        <section className="filter-row" aria-label="Filtros globales">
          <label className="filter-chip">
            <span>📅 Semana</span>
            <select value={selectedWeek} onChange={(e) => setSelectedWeek(e.target.value)}>
              {weekOptions.map((week) => <option key={week}>{week}</option>)}
            </select>
          </label>
          <label className="filter-chip">
            <span>🌐 Región</span>
            <select value={selectedRegion} onChange={(e) => setSelectedRegion(e.target.value)}>
              {regionOptions.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <label className="filter-chip wide-filter">
            <span>👤 Vendedor</span>
            <select value={selectedSeller} onChange={(e) => setSelectedSeller(e.target.value)}>
              {sellerOptions.map((seller) => <option key={seller}>{seller}</option>)}
            </select>
          </label>
          <label className="filter-chip">
            <span>🚩 Estado</span>
            <select value={selectedState} onChange={(e) => setSelectedState(e.target.value)}>
              {stateOptions.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label className="filter-chip wide-filter">
            <span>📦 Producto</span>
            <select value={selectedProduct} onChange={(e) => setSelectedProduct(e.target.value)}>
              {productOptions.map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
        </section>

        <section className="kpi-row" aria-label={`Métricas - ${subtitle}`}>
          <KpiCard emoji="💰" label="Pipeline estimado" value={currency(pipeline)} hint="USD 100,000 por PreOpp" tone="blue" featured />
          <KpiCard emoji="🔎" label="Propuestas" value={propuestas} hint="Etapa Identificada" tone="blue" />
          <KpiCard emoji="🏃‍➡️" label="Activas" value={active} hint="Validadas + interés + monto" tone="green" />
          <KpiCard emoji="🏆" label="Convertidas" value={convertidas} hint="Pasaron a Prospect" tone="teal" />
          <KpiCard emoji="🏃" label="Descartadas" value={descartadas} hint="Salen del pool activo" tone="gray" />
        </section>

        <section className="context-strip">
          <strong>{subtitle}</strong>
          <span>Semana: {selectedWeek === "Todas" ? "Todas" : selectedWeek}</span>
          <span>{filteredPreopps.length} PreOpps visibles</span>
          <span>{requiredSellers.length} vendedores &lt;100%</span>
          <span>{critical.length} críticos &lt;50%</span>
          <span>{gaps.length} con brecha</span>
        </section>

        {view === "overview" && (
          <Overview
            preopps={filteredPreopps}
            coverage={coverage}
            conMontoNuevo={conMontoNuevo}
            sinActividad14={sinActividad14}
            active={active}
            convertidas={convertidas}
            gaps={gaps.length}
          />
        )}
        {view === "vendedores" && <Vendedores coverage={coverage} />}
        {view === "preopps" && <PreOpps preopps={filteredPreopps} />}
        {view === "productos" && <Productos preopps={filteredPreopps} products={productNames} />}
        {view === "alertas" && <Alertas preopps={filteredPreopps} coverage={coverage} sinActividad7={sinActividad7} sinActividad14={sinActividad14} />}
        {view === "configuracion" && <Configuracion />}
      </section>
    </main>
  );
}

function Overview({ preopps, coverage, conMontoNuevo, sinActividad14, active, convertidas, gaps }: { preopps: PreOpp[]; coverage: ReturnType<typeof getSellerCoverage>; conMontoNuevo: number; sinActividad14: number; active: number; convertidas: number; gaps: number }) {
  const selectedSeller = coverage[0]?.seller || "Tatiana Enciso";
  const selected = preopps.slice(0, 5);
  return (
    <>
      <section className="overview-layout">
        <article className="panel match-panel">
          <div className="panel-head">
            <div>
              <h2>Match de cuentas por producto</h2>
              <p>Vendedor seleccionado: <b>{selectedSeller}</b> · lectura ejecutiva del fit por producto.</p>
            </div>
            <Pill tone="amber">Bajo cuota</Pill>
          </div>
          <div className="match-table-wrap">
            <table className="match-table">
              <thead>
                <tr><th>Cuenta</th><th>App Mod.</th><th>GenAI</th><th>Compliance FSI</th><th>IntelliDocs</th><th>Security</th></tr>
              </thead>
              <tbody>
                {(selected.length ? selected : preopps.slice(0, 5)).map((p, index) => (
                  <tr key={p.id}>
                    <td data-label="Cuenta"><b>{p.cuenta}</b><small>{p.industria}</small></td>
                    <td data-label="App Mod.">{chip(index % 2 === 0 ? "Match alto" : "Match medio")}</td>
                    <td data-label="GenAI">{chip(p.producto.includes("GenAI") ? "Match alto" : index % 3 === 0 ? "Sin match" : "Match medio")}</td>
                    <td data-label="Compliance FSI">{chip(p.producto.includes("Compliance") ? "Match alto" : "Match medio")}</td>
                    <td data-label="IntelliDocs">{chip(p.producto.includes("Intelli") ? "Match alto" : index % 2 ? "Match medio" : "Sin match")}</td>
                    <td data-label="Security">{chip(p.producto.includes("Security") ? "Match alto" : index % 2 ? "Match medio" : "Sin match")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="legend"><span>🟢 Match alto</span><span>🟠 Match medio</span><span>⚪ Sin match</span></div>
        </article>

        <article className="panel weekly-panel">
          <h2>Estado semanal</h2>
          <WeeklyStat icon="🏃‍➡️" label="Pre-oportunidades activas" hint="Con potencial en desarrollo" value={active} tone="green" />
          <WeeklyStat icon="💵" label="Con monto nuevo" hint="Se detectó plata esta semana" value={conMontoNuevo} tone="green" />
          <WeeklyStat icon="📅" label="Sin movimiento 14+ días" hint="Requiere seguimiento" value={sinActividad14} tone="amber" />
          <WeeklyStat icon="🏆" label="Convertidas a Prospect" hint="Avanzaron a Cloud Sales" value={convertidas} tone="teal" />
          <WeeklyStat icon="⚠️" label="Brechas de cobertura" hint="Requieren reemplazo" value={gaps} tone="red" />
        </article>
      </section>

      <section className="bottom-grid">
        <article className="panel">
          <div className="panel-head"><h2>Actividades de la oportunidad</h2><Link href="/preopps">Ver todas</Link></div>
          <div className="timeline">
            {preopps.slice(0, 5).map((p, i) => (
              <div className="timeline-row" key={p.id}>
                <span className="timeline-icon">{["👥", "📞", "✉️", "📝", "🔁"][i % 5]}</span>
                <div><strong>{["Reunión", "Llamada", "Email", "Nota", "Cambio de etapa"][i % 5]}</strong><small>{p.cuenta} · {p.ultimaActividad || "Sin registro"}</small></div>
              </div>
            ))}
          </div>
        </article>

        <article className="panel">
          <div className="panel-head"><h2>Plata que apareció</h2><Link href="/preopps">Ver detalle</Link></div>
          <div className="money-list">
            {preopps.slice(0, 5).map((p) => (
              <div key={p.id}>
                <span>{p.cuenta}</span>
                <b>{currency(p.montoEstimado || PIPELINE_VALUE_PER_PREOPP)}</b>
                <small className={p.variacion > 0 ? "positive" : "neutral"}>{p.variacion > 0 ? `+${currency(p.variacion)}` : "Sin cambio"}</small>
              </div>
            ))}
          </div>
        </article>

        <article className="panel">
          <div className="panel-head"><h2>Alertas y movimientos críticos</h2><Link href="/alertas">Ver todas</Link></div>
          <div className="alert-stack">
            <AlertItem tone="red" icon="🚨" title="Sin actividad" detail="PreOpps sin movimiento 14+ días" />
            <AlertItem tone="green" icon="💰" title="Monto nuevo" detail="Se detectó plata esta semana" />
            <AlertItem tone="amber" icon="🔁" title="Cambio de etapa" detail="PreOpps avanzaron en el flujo" />
            <AlertItem tone="purple" icon="🎯" title="Reemplazo" detail="Faltan PreOpps para cobertura 5/5" />
          </div>
        </article>
      </section>
    </>
  );
}

function chip(label: "Match alto" | "Match medio" | "Sin match") {
  const tone: Tone = label === "Match alto" ? "green" : label === "Match medio" ? "amber" : "gray";
  return <Pill tone={tone}>{label}</Pill>;
}

function WeeklyStat({ icon, label, hint, value, tone }: { icon: string; label: string; hint: string; value: number; tone: Tone }) {
  return <div className="weekly-stat"><span className={`round-icon ${tone}`}>{icon}</span><div><strong>{label}</strong><small>{hint}</small></div><b>{value}</b></div>;
}

function AlertItem({ icon, title, detail, tone }: { icon: string; title: string; detail: string; tone: Tone }) {
  return <div className={`alert-item ${tone}`}><span>{icon}</span><div><strong>{title}</strong><small>{detail}</small></div></div>;
}

function Vendedores({ coverage }: { coverage: ReturnType<typeof getSellerCoverage> }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div><h2>Cobertura por vendedor</h2><p>Meta: 5 PreOpps activas o en gestión por vendedor bajo 100%.</p></div>
        <Pill tone="blue">{coverage.length} vendedores visibles</Pill>
      </div>
      <div className="seller-grid">
        {coverage.map((s) => (
          <article key={s.seller} className={`seller-card ${s.brecha > 0 ? "risk" : s.preoppsRequeridas === 0 ? "done" : "ok"}`}>
            <div className="seller-card-head"><div><strong>{s.seller}</strong><small>{s.region} · Cumplimiento Q {percent(s.cumplimientoQ)}</small></div><Pill tone={s.brecha > 0 ? "amber" : "green"}>{s.estado}</Pill></div>
            <div className="coverage-number"><b>{s.active}/5</b><span>cobertura activa</span></div>
            <div className="progress"><i style={{ width: `${Math.min((s.active / 5) * 100, 100)}%` }} /></div>
            <div className="mini-metrics"><span>Propuestas: {s.propuestas}</span><span>Con monto: {s.conMonto}</span><span>Conv.: {s.convertidas}</span><span>Brecha: {s.brecha}</span><span>Desc.: {s.descartadas}</span></div>
          </article>
        ))}
      </div>
    </section>
  );
}

function PreOpps({ preopps }: { preopps: PreOpp[] }) {
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>Listado de PreOpps</h2><p>Vista operativa filtrable por vendedor, región, estado y producto.</p></div><Pill tone="blue">{preopps.length} registros</Pill></div>
      <div className="table-wrap">
        <table className="data-table">
          <thead><tr><th>Vendedor</th><th>Cuenta</th><th>Producto</th><th>Propensity</th><th>Etapa</th><th>Estado</th><th>Pipeline</th><th>Últ. actividad</th><th>Alerta</th></tr></thead>
          <tbody>{preopps.map((p) => <tr key={p.id}>
            <td data-label="Vendedor">{p.vendedor}</td>
            <td data-label="Cuenta"><b>{p.cuenta}</b><small>{p.region} · {p.industria}</small></td>
            <td data-label="Producto">{p.producto}</td>
            <td data-label="Propensity"><Pill tone={p.propensity === "Alta" ? "green" : p.propensity === "Media" ? "amber" : "gray"}>{p.propensity || "Media"}</Pill></td>
            <td data-label="Etapa"><StagePill stage={p.etapa} /></td>
            <td data-label="Estado"><StatePill state={getExecutiveState(p)} /></td>
            <td data-label="Pipeline">{currency(PIPELINE_VALUE_PER_PREOPP)}</td>
            <td data-label="Últ. actividad">{p.ultimaActividad || "Sin registro"}</td>
            <td data-label="Alerta">{getAlert(p)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

function Productos({ preopps, products }: { preopps: PreOpp[]; products: string[] }) {
  return (
    <section className="product-layout">
      <article className="panel">
        <div className="panel-head"><div><h2>Desempeño por producto</h2><p>Distribución de PreOpps por solución foco.</p></div></div>
        <div className="product-cards">
          {products.map((product) => {
            const rows = preopps.filter((p) => p.producto === product);
            return <div className="product-card" key={product}><strong>{product}</strong><div className="mini-metrics"><span>Total: {rows.length}</span><span>Activas: {rows.filter((p) => getExecutiveState(p) === "Activas").length}</span><span>Conv.: {rows.filter((p) => getExecutiveState(p) === "Convertidas").length}</span><span>{currency(rows.length * PIPELINE_VALUE_PER_PREOPP)}</span></div></div>;
          })}
        </div>
      </article>
      <article className="panel">
        <div className="panel-head"><div><h2>Matriz simple de match</h2><p>Lectura resumida para priorizar conversación producto-cuenta.</p></div></div>
        <div className="table-wrap"><table className="data-table"><thead><tr><th>Cuenta</th><th>Producto sugerido</th><th>Match</th><th>Señal</th></tr></thead><tbody>{preopps.slice(0, 12).map((p, index) => <tr key={p.id}><td data-label="Cuenta">{p.cuenta}</td><td data-label="Producto">{p.producto}</td><td data-label="Match">{chip(index % 3 === 0 ? "Match alto" : index % 3 === 1 ? "Match medio" : "Sin match")}</td><td data-label="Señal"><small>{p.senal || "Señal comercial pendiente de validar"}</small></td></tr>)}</tbody></table></div>
      </article>
    </section>
  );
}

function Alertas({ preopps, coverage, sinActividad7, sinActividad14 }: { preopps: PreOpp[]; coverage: ReturnType<typeof getSellerCoverage>; sinActividad7: number; sinActividad14: number }) {
  const gaps = coverage.filter((s) => s.brecha > 0 && s.preoppsRequeridas > 0);
  const descartesSinMotivo = preopps.filter((p) => p.etapa === "Descartada" && !p.motivoDescarte).length;
  return (
    <section className="alerts-layout">
      <article className="panel">
        <h2>Centro de alertas</h2>
        <div className="alert-stack large">
          <AlertItem tone="red" icon="🚨" title={`${gaps.length} vendedores con brecha`} detail="Faltan PreOpps para completar cobertura 5/5." />
          <AlertItem tone="amber" icon="⏱️" title={`${sinActividad7} PreOpps sin actividad 7+ días`} detail="Requieren seguimiento comercial." />
          <AlertItem tone="red" icon="🧊" title={`${sinActividad14} PreOpps sin actividad 14+ días`} detail="Riesgo alto de estancamiento." />
          <AlertItem tone="gray" icon="📝" title={`${descartesSinMotivo} descartadas sin motivo`} detail="Completar motivo para trazabilidad y reemplazo." />
        </div>
      </article>
      <article className="panel">
        <h2>Reemplazos requeridos</h2>
        <div className="replacement-list">
          {gaps.length ? gaps.map((s) => <div key={s.seller}><strong>{s.seller}</strong><span>Faltan {s.brecha} PreOpps para mantener cobertura activa.</span></div>) : <p>No hay brechas con el filtro actual.</p>}
        </div>
      </article>
    </section>
  );
}

function Configuracion() {
  const stages = ["Identificada", "Validada por owner", "Interés detectado", "Con monto estimado", "Convertida a Prospect", "Descartada"];
  const discardReasons = ["No hay fit con la necesidad", "No es prioridad del cliente", "No hay timing", "No hay presupuesto", "Cuenta mal asignada", "Producto no aplica", "Cliente no responde", "Ya existe oportunidad activa", "Otro"];
  return (
    <section className="config-grid">
      <article className="panel">
        <h2>Modelo operativo</h2>
        <ul className="rules-list">
          <li>Cada vendedor bajo 100% de cumplimiento Q debe mantener 5 PreOpps activas o en gestión durante el trimestre.</li>
          <li>Pipeline de HubSpot: <b>Preoportunidad</b>.</li>
          <li>La meta final es convertir la PreOpp a <b>Cloud Sales / Prospect</b>.</li>
          <li>Descartadas y convertidas salen del pool activo; si el vendedor queda bajo 5, se requiere reemplazo.</li>
        </ul>
      </article>
      <article className="panel">
        <h2>Etapas PreOpp</h2>
        <div className="stage-list">{stages.map((stage) => <StagePill key={stage} stage={stage} />)}</div>
      </article>
      <article className="panel">
        <h2>Estados ejecutivos</h2>
        <div className="definition-list"><div><b>Propuestas</b><span>Etapa = Identificada</span></div><div><b>Activas</b><span>Validada + Interés detectado + Con monto estimado</span></div><div><b>Convertidas</b><span>Etapa = Convertida a Prospect</span></div><div><b>Descartadas</b><span>Etapa = Descartada</span></div></div>
      </article>
      <article className="panel">
        <h2>Motivos de descarte</h2>
        <div className="reason-list">{discardReasons.map((reason) => <span key={reason}>{reason}</span>)}</div>
      </article>
    </section>
  );
}
