# Huella · 30X × Belo

> **Conectar para optimizar, no romper para evadir.**
> Prototipo de hackathon (30X × Belo, noviembre 2026). Todos los datos son **simulados**; no hay integración real con bancos, DIAN ni Banco de la República.

## El problema

Millones de personas en LATAM cobran en dólares digitales y luego mueven ese dinero a cuentas *fiat* y entre sus propias cuentas. En ese camino:

1. **Se pierde la trazabilidad del origen.** Cada banco ve un abono aislado: no sabe que viene de un pago laboral del exterior vinculado al RUT del titular, y genera revisiones, soportes extra o rechazos.
2. **Aparece el doble conteo.** Un traslado entre cuentas propias se ve igual que un ingreso nuevo, e infla el ingreso aparente frente a bancos y reportes tributarios.
3. **El usuario cancela en el último clic** porque no ve el costo real (spread + comisiones + saltos) antes de confirmar.

## La solución

| Módulo | Qué hace |
|---|---|
| **Simulador pre-operación** | Compara rutas (1 a 3 saltos), desglosa spread y comisiones en cascada, muestra neto, ETA y registros generados, y alerta sobre rutas fragmentadas. |
| **Confirmación humana** | Cotización con temporizador, checkbox obligatorio "Revisé costo total, tasa y monto neto" y encuesta de 1 clic si el usuario cancela. Nada se mueve sin confirmación explícita. |
| **Huella del dinero** | Cada salto hereda un `rootTraceId` y un `originFingerprint` (RUT + empleador + periodo). El origen se conserva desde el ingreso laboral hasta la última billetera. |
| **Reporte de ingresos** | Ingreso aparente (suma ingenua de abonos) vs. ingreso real trazado, con la lista de movimientos excluidos y su motivo, y certificado de origen de fondos en CSV. |
| **Paquete de Origen** | Borrador de los datos mínimos de la declaración de cambio, referencia corta `HUE-XXXX` que viaja con la transferencia y una vista de verificación con QR para el banco receptor, con consentimiento y expiración controlados por el usuario. |

## Stack

Vite · React · TypeScript · Tailwind CSS v4 · Recharts · Vitest. El motor (`src/engine/`) son funciones puras con tests; los datos simulados viven en `src/data/`.

```bash
npm install
npm run dev     # http://localhost:5173
npm test
npm run build
```

## Relación con FinCare

La tecnología de huella transaccional y la contabilidad correcta entre cuentas propias (separar ingresos reales de traslados internos para evitar el doble conteo) son parte del núcleo de **FinCare**, la app de finanzas personales AI-native para Colombia que venimos desarrollando desde hace meses.

Este prototipo se construyó durante la hackathon a partir de esa visión, y deja los rieles (modelo de datos de la huella, motor de cotización y clasificación, y el Paquete de Origen) para integrarlos en FinCare en la siguiente etapa.

## Límites del prototipo

- Datos 100 % simulados: RUT, NIT, tasas y tarifas son ilustrativos.
- El numeral cambiario solo se **sugiere**; su validación corresponde al intermediario del mercado cambiario.
- El hash es simulado y no hay firma criptográfica real.
- Las operaciones confirmadas en la sesión viven en memoria; el QR de verificación funciona en otro dispositivo para las huellas de los datos simulados.
- No constituye asesoría tributaria ni cambiaria.
