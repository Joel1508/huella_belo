# Huella — Prototipo Hackathon 30X x Belo

Prototipo frontend con DATOS 100% SIMULADOS. Sin backend, sin datos reales, sin APIs externas.
Lema: "Conectar para optimizar, no romper para evadir".

## Reglas no negociables
- Todo dato es mock (RUT/NIT ficticios, p. ej. `1.000.000.001-7`, `900.000.001-2`). Nunca datos reales.
- El usuario SIEMPRE revisa y confirma explícitamente antes de cualquier operación (no hay automatismos que muevan dinero).
- Ningún texto sugiere evadir controles. Banner fijo: "Prototipo con datos simulados. No constituye asesoría tributaria ni integración real con DIAN/bancos."
- Tasas y tarifas son ilustrativas (constantes en `src/data/`), no cotizaciones reales.

## Stack
Vite + React + TypeScript + Tailwind CSS + lucide-react + Recharts. Estado: React state/context (Zustand solo si hace falta).
Router: react-router-dom. Deploy: Vercel. Sin shadcn, para ahorrar tiempo de setup; componentes propios simples en `src/components/ui/`.
Idioma de la UI: español (Colombia). Moneda: formato `Intl.NumberFormat('es-CO')`.

## Estructura
```
src/
  data/        mock: accounts.ts, counterparties.ts, rails.ts, events.ts, fx.ts
  engine/      lógica pura y testeable (sin React)
    quote.ts       calcula cotización por ruta (spread, fees, neto, %costo, ETA, registros)
    routes.ts      genera/compara rutas posibles origen→destino (1 a 3 saltos)
    classify.ts    clasifica naturaleza de un movimiento (mismo RUT ⇒ TRASLADO_PROPIO)
    income.ts      ingreso aparente (ingenuo) vs ingreso real (deduplicado)
    trace.ts       construye árbol/timeline por rootTraceId
  types/index.ts  tipos del dominio (fuente de verdad)
  components/  ui/ + componentes de dominio
  pages/       Home, Simulator, Confirm, Trace, Report
```

## Pantallas
1. **Home / Mi dinero**: saldos (USD digital, COP banco, billetera). KPI clave: "Ingreso real" vs "Ingreso aparente" (doble conteo evitado). Últimos movimientos con su etiqueta de naturaleza.
2. **Simulador pre-operación**: formulario (cuenta origen, cuenta destino, país, entidad, monto). Lista de rutas comparadas (cards): neto a recibir, costo total %, ETA, n.º de registros generados. Mejor ruta destacada. Desglose tipo cascada: bruto → spread → comisiones → neto. Alerta si la ruta es fragmentada (más saltos = más costo y más registros que pueden duplicarse).
3. **Confirmación (human-in-the-loop)**: resumen final congelado + temporizador de cotización (60 s). Checkbox "Revisé costo total, tasa y monto neto". Botón Confirmar ⇒ crea los TraceEvent con un rootTraceId compartido. Botón Cancelar con encuesta de 1 clic "¿Por qué cancelas?" (métrica del Dolor B).
4. **Trazabilidad / Huella**: timeline de un pago: Ingreso laboral (Empleador, NIT, RUT del usuario) → Conversión USD→COP → Traslado propio Banco A→Billetera B → Pago/retiro. Cada nodo muestra: eventId, rootTraceId, naturaleza, cuentas, montos, FX, soporte/evidencia, estado de conciliación, si es reportable. Visual: el "hilo" del origen se conserva en todos los saltos.
5. **Reporte de ingresos**: tabla + gráfico de barras: "Lo que vería cada entidad por separado" (suma ingenua de abonos) vs "Ingreso real trazado". Detalle de qué movimientos se excluyeron y por qué. Botón "Descargar certificado de origen de fondos (simulado)" (CSV o print-to-PDF).

## Tipos del dominio
Fuente de verdad: `src/types/index.ts` (leerlo, no redefinir). Resumen:
- `Account` (taxId, isOwnAccount, type: digital_usd_wallet | bank_cop | mobile_wallet_cop, balance)
- `Counterparty` (relationship: employer | freelance_client | third_party, NIT)
- `PaymentRail` (spreadBps, fixedFee, percentageFeeBps, etaMinutes, frictionRisk)
- `FxRate` (midRate)
- `TraceEvent` = la huella: rootTraceId compartido, parentEventId, eventType, incomeClassification, countsAsNewIncome, originFingerprint
- Simulador: `Route`, `QuoteLine`, `Quote`
Datos mock en `src/data/` (accounts, counterparties, rails, fx, events). Exportan constantes tipadas; `SOFIA_RUT` en accounts.ts.

## Reglas del motor
- `classify`: origen y destino con el mismo taxId y la misma moneda ⇒ own_account_transfer; si cambia la moneda ⇒ fx_conversion; si entra desde un employer o freelance_client ⇒ labor_income; si sale a un third_party ⇒ third_party_payment.
- `income.aparente` = suma (en COP, usando fxMidRateUsed) de todo abono (toAccountId) a cuentas propias.
- `income.real` = suma (en COP) de eventos con `countsAsNewIncome === true`.
- `quote` por salto: `tasa = mid * (1 - spreadBps/10000)`; `fee = fixedFee + monto*percentageFeeBps/10000`; el neto de un salto es el bruto del siguiente; `registrosGenerados = hops.length`; `costoTotal` = (monto*mid compuesto) - neto.
- Funciones puras + tests mínimos con Vitest solo para `engine/`.

## Guion de demo (3 min)
Sofía, desarrolladora en Bogotá, cobra USD 2.000 de una empresa extranjera → simula 3 rutas a su cuenta COP → ve el costo real y elige → confirma → la huella muestra el hilo desde el ingreso hasta su billetera → el reporte muestra "ingreso aparente $X / ingreso real $Y: doble conteo evitado".

## Estilo de trabajo para Claude Code
- Tareas pequeñas, un archivo o una pantalla por instrucción. No leer node_modules ni dist.
- No reescribir archivos completos para cambios pequeños; editar.
- Al terminar cada tarea: `npm run build` debe pasar.
