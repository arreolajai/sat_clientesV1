# Control Fiscal SAT — PWA Multiplataforma

Aplicación Web Progresiva (PWA) diseñada para registrar, actualizar y visualizar gráficamente el cumplimiento de obligaciones fiscales ante el **SAT (México)** para **Personas Físicas**, **Personas Morales** y **Personas Morales con Fines No Lucrativos**.

## Características Principales

- **Almacenamiento 100% Local y Offline:** IndexedDB (`idb-keyval`) como motor principal con respaldo automático en `LocalStorage` y compresión **`lz-string`** en tiempo real.
- **Gestión de Contribuyentes:** Alta, edición, búsqueda y filtrado por clasificación (PF, PM, Sin Fines de Lucro) con validación de RFC (12 o 13 caracteres).
- **Matriz Anual Interactiva (Ene–Dic):** Semáforo visual con actualización en 1 clic o captura detallada de fecha de presentación, folio/acuse y observaciones, más catálogo personalizable.
- **Dashboard Ejecutivo KPI:** Gráficas con Recharts (barras apiladas mensuales, anillo de distribución, ranking de clientes e indicador circular individual).
- **Reportes Ejecutivos Sin Servidor:** Exportación a **PDF tamaño carta multipágina** (`jspdf`), **Imagen PNG de alta resolución** (`html-to-image` + soporte `navigator.share` en móviles) e **Impresión directa** (`@media print`).
- **Respaldos Portables:** Exportación e importación de archivos `.json` comprimidos con vista previa de registros y recordatorio automático cada 7 días.

## Desarrollo Local

```bash
npm install
npm run dev
```

## Compilación y Despliegue (Vercel o GitHub Pages)

```bash
npm run build
```

### Opción A: Vercel
1. Sube el contenido de `sat-cumplimiento-pwa` a la raíz de un repositorio en **GitHub**.
2. Impórtalo en **Vercel** (Framework Preset: **Vite**).
3. Comando de build: `npm run build` | Directorio de salida: `dist`.

### Opción B: GitHub Pages (Automático con GitHub Actions)
1. Asegúrate de subir el contenido de `sat-cumplimiento-pwa` (incluyendo `.github/workflows/deploy-pages.yml`) en la **raíz** de tu repositorio en la rama `main`.
2. En GitHub, entra a **Settings → Pages → Build and deployment → Source** y selecciona **GitHub Actions**.
3. En la pestaña **Actions**, ejecuta o espera a que termine el workflow **Desplegar PWA en GitHub Pages**.

