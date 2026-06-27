# PreOpp Radar

App Next.js multipágina para monitorear pre-oportunidades comerciales.

## Versión v7

Incluye:
- Diseño premium tipo SaaS, inspirado en el mockup inicial.
- Navegación real por páginas: `/`, `/vendedores`, `/preopps`, `/productos`, `/alertas`, `/configuracion`.
- KPIs con emojis del lado derecho.
- Pipeline estimado = PreOpps visibles x USD 100,000.
- Filtros globales: semana, región, vendedor, estado y producto.
- El filtro de región también filtra el dropdown de vendedores.
- Si cambias la región y el vendedor seleccionado no pertenece a esa región, el vendedor vuelve automáticamente a “Todos”.
- El filtro de producto se recalcula según región y vendedor.
- Responsive para laptop, tablet y móvil.
- Data local de ejemplo en `data/sample.json`.

## Uso local

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Seguridad

No incluye datos reales, credenciales, tokens ni conexión directa a Google Sheets o HubSpot.


## Actualización v8 — filtro de semana

- El filtro de Semana ahora es funcional y recalcula KPIs, vendedores, productos, alertas y listado de PreOpps.
- La data debe incluir `Semana_ID` y `Semana_Label` en la pestaña/vista que alimenta la app.
- Si se selecciona una semana, las métricas se calculan solo con las PreOpps visibles de esa semana.
