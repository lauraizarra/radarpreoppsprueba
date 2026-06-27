# Prompts de trabajo — PreOpp Radar

## Prompt maestro

Actualizar PreOpp Radar como app multipágina en Next.js con diseño premium SaaS: sidebar azul navy, fondo claro, tarjetas blancas, filtros superiores, KPIs con emojis a la derecha y responsive para laptop y móvil. La navegación debe usar rutas reales, no anclas.

Rutas:
- Overview → `/`
- Vendedores → `/vendedores`
- Pre-oportunidades → `/preopps`
- Productos → `/productos`
- Alertas → `/alertas`
- Configuración → `/configuracion`

## KPIs

Usar estos KPIs:
- 💰 Pipeline estimado = PreOpps visibles × USD 100,000
- 🔎 Propuestas = Etapa `Identificada`
- 🏃‍➡️ Activas = Etapa `Validada por owner`, `Interés detectado` o `Con monto estimado`
- 🏆 Convertidas = Etapa `Convertida a Prospect`
- 🏃 Descartadas = Etapa `Descartada`

Los emojis deben ir del lado derecho de la tarjeta, como acento visual.

## Filtros

Agregar filtros funcionales:
- Semana
- Región
- Vendedor
- Estado
- Producto

Cuando se selecciona un vendedor, recalcular KPIs y listados solo para ese vendedor. Si el filtro está en “Todos”, mostrar totales generales.

## Validación

Antes de entregar:
- `npm install`
- `npm run build`
- Probar rutas: `/`, `/vendedores`, `/preopps`, `/productos`, `/alertas`, `/configuracion`.
- Confirmar responsive.
- Confirmar que no hay datos reales ni credenciales.


## Actualización v8 — filtro de semana

- El filtro de Semana ahora es funcional y recalcula KPIs, vendedores, productos, alertas y listado de PreOpps.
- La data debe incluir `Semana_ID` y `Semana_Label` en la pestaña/vista que alimenta la app.
- Si se selecciona una semana, las métricas se calculan solo con las PreOpps visibles de esa semana.
