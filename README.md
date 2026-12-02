# Pronting · CTRLHACK

Biblioteca interna del equipo con tres secciones:

- **Prompts**: plantillas probadas que producen un resultado final. Rellenas variables, copias y pegas en la herramienta (ChatGPT, Claude, Gemini, Midjourney…). Cada prompt indica qué skills o plugins **necesita**.
- **Skills**: instrucciones empaquetadas (SKILL.md + archivos) que enseñan a una IA una tarea repetible: para qué sirven, cómo funcionan, cómo se usan, instalación, contenido para copiar y **archivos para descargar**.
- **Plugins**: extensiones de herramientas (conectores, MCP, comandos), con la misma ficha.

Todo puede tener **referencias**: imágenes, videos y links de TikTok/YouTube/Instagram con vista previa.

Solo para miembros invitados. Entran con su cuenta de Google.

## Arquitectura (v2)

```
Navegador (React + Vite)
  ├── Firebase Auth (Google) ............ quién eres
  ├── Firestore ......................... prompts, recursos, versiones, miembros
  │     └── firestore.rules ............. solo miembros leen/escriben (la seguridad real)
  └── Cloudflare Pages
        ├── dist/ ....................... la app
        └── functions/ .................. API
              ├── POST/DELETE /api/upload  sube/borra imágenes, videos y adjuntos en R2
              ├── POST /api/preview ...... vista previa de links (TikTok, YouTube, IG, OG)
              └── GET  /media/<key> ...... sirve archivos de R2 (con Range para video)
                    └── Cloudflare R2 (bucket pronting-media)
```

- **Fuente de verdad: Firestore.** Los `.md` de `prompts/` son solo semillas para la carga inicial (`npm run seed`).
- **Sin claves privadas en el servidor.** Las funciones validan el token de Firebase del usuario y consultan su membresía en Firestore con ese mismo token.
- **Archivos:** imágenes (PNG, JPG, WEBP, GIF, AVIF) y videos (MP4, WEBM, MOV) hasta 95 MB. SVG/HTML no se aceptan (podrían ejecutar código).
- **Links:** TikTok y YouTube vía oEmbed oficial; Instagram con su embed público; cualquier otra web por Open Graph. La miniatura se copia a R2 porque las de TikTok/IG caducan.
- **Conflictos:** cada guardado sube `version` en 1. Si dos personas editan a la vez, el segundo guardado se rechaza en vez de pisar al primero. Cada edición deja una copia en `prompts/{id}/versiones`.

### Modelo de datos

| Colección | Contenido |
|---|---|
| `miembros/{email}` | `rol` (admin \| miembro), `nombre`, `invitadoPor`, `creadoEn` |
| `prompts/{id}` | título, descripción, categoría, tags, herramientas, estado, variables[], partes[], notas, `version`, `portada`, autor y fechas |
| `prompts/{id}/recursos/{rid}` | `tipo` (imagen \| video \| link), `url`, `key` en R2, `thumb`, `titulo`, `autor`, `proveedor`, `embed`, `nota` |
| `prompts/{id}/versiones/{vid}` | copia del prompt antes de cada edición (solo se agrega) |
| `kits/{id}` | skill o plugin: `tipo`, `origen` (propio \| tercero), nombre, descripción, plataformas, tags, estado, `paraQue`, `comoFunciona`, `comoSeUsa`, `instalacion`, `enlace`, `contenido` (SKILL.md/config) |
| `kits/{id}/recursos`, `kits/{id}/versiones` | igual que en prompts; `tipo: archivo` = adjunto descargable |
| `categorias/{id}` | categorías creadas por el equipo (`nombre`, `color` 0–7, `orden`). Las 4 fijas no se guardan |
| `invitaciones/{token}` | link de un solo uso: `rol`, `expira`, `usada`, `usadaPor`. El id ES el secreto del link |

Los prompts tienen además `requiere: string[]` (ids de `kits`).

Permisos: **miembro** ve, crea y edita prompts, skills y plugins, y sube archivos. **Admin** además elimina, borra cualquier archivo, maneja miembros, crea links de invitación y categorías.

**Links de invitación:** un admin crea un link (rol + vencimiento de 1, 7 o 30 días). Quien lo abre entra con Google y acepta; en la misma escritura se crea su fila en `miembros` y el link queda marcado como usado. Las reglas impiden reusarlo, usarlo vencido o cambiar el rol.

**Adjuntos descargables** (skills/plugins): `.zip .skill .plugin .md .txt .json .yaml .yml .toml .tgz .gz`, hasta 95 MB. Se guardan y sirven SIEMPRE como descarga (`application/octet-stream` + `Content-Disposition: attachment`): el navegador nunca los abre como página.

## Puesta en marcha (una sola vez)

### 1. Firebase
1. [console.firebase.google.com](https://console.firebase.google.com) → **Agregar proyecto** (ej. `pronting-ctrlhack`). Analytics no hace falta.
2. **Authentication → Comenzar → Google** → habilitar.
3. **Firestore Database → Crear base de datos** → modo producción → región `southamerica-east1` (São Paulo, la más cercana a La Paz).
4. **Configuración del proyecto → Tus apps → Web (`</>`)** → registrar → copia `apiKey`, `authDomain`, `projectId`, `appId` a un archivo `.env` (plantilla en `.env.example`).
5. Publicar las reglas: `npx firebase login` y luego `npx firebase use --add` (elige el proyecto) y `npm run deploy:rules`.

### 2. Cloudflare
1. [dash.cloudflare.com](https://dash.cloudflare.com) → **R2** → activar (pide tarjeta, pero 10 GB y la descarga son gratis) → **Crear bucket** `pronting-media`.
2. `npx wrangler login`
3. En `wrangler.toml`, cambia `FIREBASE_PROJECT_ID` por el id real.
4. Primer deploy: `npm run deploy`. Te da una URL `https://pronting.pages.dev` (o similar).
5. En Cloudflare → **Workers & Pages → pronting → Settings → Variables and Secrets**, agrega las 4 variables `VITE_FIREBASE_*` si vas a construir desde Git (ver "Deploy automático").
6. En Firebase → **Authentication → Configuración → Dominios autorizados** → agrega `pronting.pages.dev` (y tu dominio si usas uno).

### 3. Primeros datos
```bash
# Clave de servicio: Firebase → Configuración → Cuentas de servicio → Generar clave privada.
# Guárdala FUERA del repo. Da acceso total a la base: bórrala después.
GOOGLE_APPLICATION_CREDENTIALS=~/claves/pronting-service-account.json \
FIREBASE_PROJECT_ID=pronting-ctrlhack \
npm run seed -- --admin tu@gmail.com,socio@gmail.com
```
Carga los 4 prompts semilla como **borrador** (no se han probado de verdad todavía) y deja a esos correos como admin. Al resto se le invita desde la app (**Miembros**).

## Desarrollo local

```bash
npm install
cp .env.example .env              # con tus datos de Firebase, o modo emulador (abajo)
npm run build                      # dist/ lo necesita wrangler
npm run dev:api                    # funciones + R2 local en :8788
npm run dev                        # app en :5173 (proxy de /api y /media a :8788)
```

**Con emuladores (sin tocar la base real, necesita Java 11+):**
```bash
npm run emu                                        # Auth :9099, Firestore :8080, UI :4000
# .env:      VITE_USE_EMULATORS=1  VITE_FIREBASE_PROJECT_ID=demo-pronting  VITE_FIREBASE_API_KEY=demo
# .dev.vars: copia .dev.vars.example
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run seed -- --admin tu@gmail.com
```
En el emulador, "Entrar con Google" abre una cuenta de prueba: usa el mismo correo que pasaste a `--admin`.

### Comandos
| Comando | Qué hace |
|---|---|
| `npm run check` | tipos (app + funciones) y pruebas de links. Correr antes de cada PR |
| `npm run test:reglas` | prueba `firestore.rules` contra el emulador (Java 11+) |
| `npm run build` | build de producción |
| `npm run deploy` | build + publica en Cloudflare Pages |
| `npm run deploy:rules` | publica `firestore.rules` |
| `npm run seed` | carga semillas y admins (ver arriba) |

### Deploy automático (opcional)
Cloudflare → Workers & Pages → pronting → **Settings → Builds → Connect to Git** → `StarLabs-Forge/pronting`, rama `main`, comando `npm run build`, salida `dist`. Agrega las variables `VITE_FIREBASE_*`. Desde ahí cada merge a `main` publica solo, y cada PR tiene su URL de prueba.

## Costos (equipo chico)
| Servicio | Plan gratis | Cuándo se paga |
|---|---|---|
| Firestore | 1 GiB, 50k lecturas/día | muy lejos con un equipo de pocas personas |
| Firebase Auth | gratis con Google | — |
| Cloudflare Pages + Functions | 100k peticiones/día | — |
| R2 | 10 GB, descargas sin costo | US$0,015/GB-mes desde 10 GB (videos lo llenan primero) |

## Seguridad: lo que hay que saber
- La config web de Firebase (`.env`) no es secreta; la protección está en `firestore.rules`. **No publiques la app sin desplegar las reglas.**
- Los archivos en `/media/` no piden sesión (las etiquetas `<img>`/`<video>` no pueden mandarla). Están protegidos por URLs con UUID imposibles de adivinar: no compartas esas URLs fuera del equipo.
- Si quitas a un miembro, pierde acceso a Firestore al instante; la API de subida puede tardar hasta 1 minuto en enterarse (caché).
- La clave de servicio de `seed` da acceso total: no la subas al repo (`.gitignore` ya bloquea `*service-account*.json`).
