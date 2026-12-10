# Corrección de Publicación en GitHub Pages (`deploy.yml`)

Este plan agrega un flujo de despliegue actualizado y listo para producción en el proyecto para resolver el error `No artifacts named "github-pages" were found` y eliminar la advertencia de deprecación de Node.js 20 al publicar **Gym Tracker Versión 12.4** en GitHub Pages.

---

## Revisión de Usuario y Decisiones Confirmadas

> [!IMPORTANT]
> Tu código de la **Versión 12.4** compiló sin errores (GitHub generó el artefacto `1`). El fallo ocurrió únicamente en el flujo de publicación de GitHub Actions.

- **Diagnóstico confirmado**: El flujo actual en tu repositorio corre compilación, carga del artefacto y publicación dentro de un **único job** (`deploy`) usando versiones antiguas de las acciones oficiales (`@v4` sobre Node 20 forzado a Node 24). Esa combinación dispara tanto la advertencia de deprecación como la condición de carrera en la que `deploy-pages` consulta el artefacto `github-pages` antes de que la API de GitHub termine de indexarlo.
- **Solución elegida (Confirmado)**: Incorporar el flujo `deploy.yml` corregido y actualizado directamente en el proyecto para que, al subirlo a GitHub, reemplace al anterior automáticamente.
- **Versión de la app**: Se mantiene en **Versión 12.4** (no se altera la lógica ni la interfaz de la app).

> [!TIP]
> Mientras tanto, si querés probar si la corrida #54 fue un retraso momentáneo de GitHub, también podés tocar **Re-run jobs → Re-run all jobs** en la captura que pasaste; igual conviene subir este `deploy.yml` actualizado para resolver el problema de raíz y sacar el aviso de Node 20.

---

## 1. Visión General y Concepto Central

- **Qué resuelve**: Evita los fallos intermitentes al publicar en GitHub Pages por desincronización de artefactos y elimina por completo las advertencias de ejecución forzada de Node 20 sobre Node 24.
- **Para quién**: Para que cada vez que subas una nueva versión desde AI Studio a tu rama `main`, la publicación en GitHub Pages termine en verde en el primer intento.
- **Valor principal**: Pipeline oficial, estable, mantenible y compatible con los runners actuales de GitHub (Node 24).

---

## 2. Experiencia de Publicación y Flujo

1. **Disparadores**: Se ejecuta automáticamente en cada `push` a `main` y además habilita `workflow_dispatch` para poder relanzar una publicación manualmente desde la pestaña *Actions* cuando quieras.
2. **Paso 1 — Job `build` (Compilación y empaquetado)**:
   - Descarga el código con `actions/checkout@v5`.
   - Configura Node 22 LTS con `actions/setup-node@v5` (rápido y compatible con todas las dependencias nativas del proyecto).
   - Configura el entorno de GitHub Pages con `actions/configure-pages@v6`.
   - Instala dependencias (`npm install`) y compila la aplicación (`npm run build`), generando la carpeta de salida lista para servir.
   - Empaqueta y sube el artefacto oficial `github-pages` con `actions/upload-pages-artifact@v5`.
3. **Paso 2 — Job `deploy` (Publicación aislada)**:
   - Declara dependencia explícita sobre `build` (`needs: build`), garantizando que la carga del artefacto finalice por completo antes de iniciar el despliegue.
   - Publica en el entorno `github-pages` usando `actions/deploy-pages@v5` con los permisos requeridos (`pages: write` e `id-token: write`).

---

## 3. Decisiones Clave y Compromisos

- **Separar `build` y `deploy` en dos jobs dependientes**
  - *Enfoque elegido*: Arquitectura oficial de dos jobs (`build` → `deploy` con `needs: build`) y control de concurrencia (`group: "pages"`, `cancel-in-progress: false`).
  - *Por qué*: Aísla los permisos de escritura de Pages solo al job de despliegue y elimina el choque de tiempos entre subir el artefacto y consultar sus metadatos en el mismo paso.
  - *Alternativa descartada*: Mantener un único job con una pausa manual (`sleep`), que es menos prolijo y no sigue la recomendación oficial de GitHub.
- **Actualizar todas las acciones oficiales a sus versiones nativas de Node 24**
  - *Enfoque elegido*: `checkout@v5`, `setup-node@v5`, `configure-pages@v6`, `upload-pages-artifact@v5` y `deploy-pages@v5`.
  - *Por qué*: Elimina de raíz las advertencias de deprecación de Node 20 y asegura compatibilidad con la nueva API de artefactos de GitHub.
- **Usar Node 22 LTS + `npm install` para la compilación del proyecto**
  - *Enfoque elegido*: Runtime del runner en Node 24 (para las acciones) y entorno de compilación de la app en Node 22 LTS con `npm install && npm run build`.
  - *Por qué*: Evita errores de lockfile desfasado o compilaciones lentas de paquetes nativos en los servidores de GitHub, garantizando builds reproducibles y rápidos.

---

## 4. Arquitectura del Flujo de Despliegue *(Referencia Técnica)*

### Diagrama del Pipeline en GitHub Actions

```text
Push a rama "main" (o disparo manual workflow_dispatch)
                         │
                         ▼
┌──────────────────────────────────────────────────────────┐
│  JOB 1: build (ubuntu-latest)                            │
│   1. actions/checkout@v5                                 │
│   2. actions/setup-node@v5 (Node 22 LTS)                 │
│   3. actions/configure-pages@v6                          │
│   4. npm install && npm run build  ──▶  carpeta ./dist   │
│   5. actions/upload-pages-artifact@v5 (path: ./dist)     │
└────────────────────────┬─────────────────────────────────┘
                         │  (artefacto "github-pages" confirmado)
                         ▼  needs: build
┌──────────────────────────────────────────────────────────┐
│  JOB 2: deploy (ubuntu-latest · env: github-pages)       │
│   Permisos: pages: write · id-token: write               │
│   1. actions/deploy-pages@v5  ──▶  URL pública publicada │
└──────────────────────────────────────────────────────────┘
```

### Validación Posterior
- Al aprobar este plan, se creará el workflow actualizado en el proyecto y se verificará que la compilación local de la aplicación siga pasando sin advertencias ni cambios en la interfaz.
