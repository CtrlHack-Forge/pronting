/**
 * Convierte el texto libre de "Instalación" en pasos estructurados.
 * Sin migraciones: los registros antiguos (texto plano) siguen funcionando.
 *
 * Convenciones del texto (todas opcionales):
 *  - Una línea en blanco separa pasos. Una línea numerada ("2. …") también abre paso nuevo.
 *  - Una línea "Claude Web:", "Claude Desktop:" o "Claude Code:" (con o sin texto detrás)
 *    limita los pasos siguientes a esa plataforma hasta la próxima marca.
 *    La línea "General:" vuelve a valer para todas. Sin marca, el paso vale para todas.
 *  - Las líneas que parecen comandos (`$ …`, `/plugin …`, `npx …`, rutas `~/…`, bloques ```)
 *    se muestran como comandos copiables.
 */

export type IconoPaso = 'descarga' | 'comando' | 'configurar' | 'paso'
export type IconoOpcion = 'web' | 'escritorio' | 'terminal'

export interface PasoInstalacion {
  id: string
  titulo: string
  descripcion: string
  comandos: string[]
  /** null = vale para todas las plataformas. */
  plataformas: string[] | null
  icono: IconoPaso
}

export interface OpcionPlataforma {
  id: string
  etiqueta: string
  descripcion: string
  icono: IconoOpcion
}

/** Plataformas de Claude para instalar Skills. Otros recursos pueden pasar sus propias opciones. */
export const PLATAFORMAS_CLAUDE: OpcionPlataforma[] = [
  { id: 'web', etiqueta: 'Claude Web', descripcion: 'Navegador', icono: 'web' },
  { id: 'desktop', etiqueta: 'Claude Desktop', descripcion: 'App de escritorio', icono: 'escritorio' },
  { id: 'code', etiqueta: 'Claude Code', descripcion: 'Terminal', icono: 'terminal' },
]

const RE_SECCION = /^\s*(?:[#>*-]+\s*)*claude\s+(web|desktop|code)\s*(?::(.*)|$)/i
const RE_GENERAL = /^\s*(?:[#>*-]+\s*)*(general|todas(?: las plataformas)?)\s*:(.*)$/i
const RE_ITEM = /^\s*\d+[.)]\s+/
const RE_COMANDO = /^(\$\s|`|\/[a-z]|npx\s|npm\s|pnpm\s|yarn\s|pip\s|git\s|cp\s|mv\s|mkdir\s|unzip\s|curl\s|wget\s|~\/|\.\/)/i

interface LineaBruta {
  texto: string
  comando: boolean
}

function limpiarComando(texto: string): string {
  return texto.replace(/^`+|`+$/g, '').replace(/^\$\s+/, '').trim()
}

function iconoPara(texto: string): IconoPaso {
  const t = texto.toLowerCase()
  if (/descarg|\.zip|subir|carpeta|archivo/.test(t)) return 'descarga'
  if (/comando|terminal|npx|install|instal|\/plugin/.test(t)) return 'comando'
  if (/configur|ajuste|permis|activ|habilit|capacidad/.test(t)) return 'configurar'
  return 'paso'
}

function construirPaso(lineas: LineaBruta[], plataformas: string[] | null, indice: number): PasoInstalacion {
  const comandos = lineas.filter((l) => l.comando).map((l) => limpiarComando(l.texto)).filter(Boolean)
  const textos = lineas.filter((l) => !l.comando).map((l) => l.texto)
  const primera = (textos[0] ?? '').replace(/:$/, '') || 'Ejecutar comando'
  // Un título largo se corta en palabra completa; el texto entero pasa a la descripción.
  const largo = primera.length > 60
  const titulo = largo ? `${primera.slice(0, 60).replace(/\s+\S*$/, '')}…` : primera
  const descripcion = [largo ? primera : '', ...textos.slice(1)].filter(Boolean).join(' ')
  return {
    id: `${indice + 1}-${titulo.toLowerCase().replace(/[^a-z0-9áéíóúñ]+/g, '-').slice(0, 40)}`,
    titulo,
    descripcion,
    comandos,
    plataformas,
    icono: iconoPara(`${titulo} ${descripcion}`),
  }
}

export function parsearInstalacion(texto: string): PasoInstalacion[] {
  const pasos: PasoInstalacion[] = []
  let plataforma: string | null = null
  let plataformaBloque: string | null = null
  let bloque: LineaBruta[] = []
  let dentroCodigo = false

  const agregar = (texto: string, comando: boolean) => {
    if (!bloque.length) plataformaBloque = plataforma
    bloque.push({ texto, comando })
  }
  const cerrar = () => {
    if (bloque.length) pasos.push(construirPaso(bloque, plataformaBloque ? [plataformaBloque] : null, pasos.length))
    bloque = []
  }

  for (const crudo of texto.replace(/\r/g, '').split('\n')) {
    const linea = crudo.trim()

    if (linea.startsWith('```')) {
      if (!dentroCodigo) {
        dentroCodigo = true
      } else {
        dentroCodigo = false
      }
      continue
    }
    if (dentroCodigo) {
      if (linea) agregar(linea, true)
      continue
    }

    const seccion = RE_SECCION.exec(linea)
    const general = RE_GENERAL.exec(linea)
    if (seccion || general) {
      cerrar()
      const resto = ((seccion ? seccion[2] : general?.[2]) ?? '').trim()
      plataforma = seccion ? seccion[1].toLowerCase() : null
      if (resto) agregar(resto, RE_COMANDO.test(resto))
      continue
    }

    if (!linea) {
      cerrar()
      continue
    }
    if (RE_ITEM.test(linea)) cerrar()
    const sinNumero = linea.replace(RE_ITEM, '')
    agregar(sinNumero, RE_COMANDO.test(sinNumero))
  }
  cerrar()
  return pasos
}

/** Heurística de seguridad: avisa de scripts, comandos con privilegios o permisos. No sustituye la revisión humana. */
export function analizarRiesgos(...textos: string[]): string[] {
  const todo = textos.join('\n')
  const avisos = new Set<string>()
  if (/```(bash|sh|shell|zsh|powershell|ps1|python|py|js|javascript|ts|typescript)\b/i.test(todo)) {
    avisos.add('Incluye bloques de código ejecutable (script).')
  }
  if (/[\w./-]+\.(sh|py|js|ts|ps1|bat|exe)\b/i.test(todo)) {
    avisos.add('Menciona archivos de script que se ejecutarían en tu equipo.')
  }
  if (/\bsudo\b|\bchmod\b|\brm\s+-r|curl[^\n]*\|\s*(sh|bash)/i.test(todo)) {
    avisos.add('Usa comandos con privilegios o que descargan y ejecutan código.')
  }
  if (/allowed[-_]tools|\bpermisos?\b|\bpermisos adicionales\b|\bacceso a\b/i.test(todo)) {
    avisos.add('Solicita permisos o acceso adicional. Revísalos antes de aprobarlos.')
  }
  if (/\bnpx\s|npm (install|i)\b|pnpm (add|install)\b|pip install|\/plugin install/i.test(todo)) {
    avisos.add('Instala paquetes desde un registro externo.')
  }
  return [...avisos]
}

/**
 * Plataformas que el texto nombra de verdad (con "Claude Web:", "Claude Desktop:"…).
 * Si no nombra ninguna, devuelve []: la guía no muestra selector para no sugerir compatibilidades
 * que el recurso no declara.
 */
export function opcionesConPasos(pasos: PasoInstalacion[], opciones: OpcionPlataforma[]): OpcionPlataforma[] {
  const nombradas = new Set(pasos.flatMap((p) => p.plataformas ?? []))
  return opciones.filter((o) => nombradas.has(o.id))
}

export type Alcance = 'global' | 'proyecto'

/**
 * Dónde queda instalado lo que hace un comando, según la ruta que usa:
 *  - ~/.claude/…, $HOME, %USERPROFILE%, --scope user → global (todos tus proyectos)
 *  - .claude/… o ./.claude/… relativo, --scope project → solo este proyecto
 * Sin ruta reconocible → null (no se adivina).
 */
export function alcanceComando(comando: string): Alcance | null {
  if (/(~|\$HOME|%USERPROFILE%)[\/]\.claude\b|--scope[= ]user\b/i.test(comando)) return 'global'
  if (/(^|[\s"'=])(\.\/)?\.claude[\/]|--scope[= ]project\b/i.test(comando)) return 'proyecto'
  return null
}

/**
 * Plantillas de partida para el editor. Son una base para editar (los nombres entre < > se
 * reemplazan); los menús de cada app pueden cambiar, así que conviene revisarlas contra la
 * documentación oficial antes de publicar.
 */
export const PLANTILLAS_INSTALACION: { id: string; etiqueta: string; para: 'skill' | 'plugin' | 'ambos'; texto: string }[] = [
  {
    id: 'skill-claude',
    etiqueta: 'Skill en Claude (Web, Desktop y Code)',
    para: 'skill',
    texto: `General:
1. Descarga el archivo <nombre>.zip desde "Archivos y referencias".

Claude Web:
2. Abre Configuración → Capacidades y activa Skills.
3. En Skills, sube el archivo .zip.

Claude Desktop:
2. Abre Configuración → Capacidades y activa Skills.
3. En Skills, sube el archivo .zip.

Claude Code:
2. Para tenerla en todos tus proyectos, descomprímela en tu carpeta personal:
\`\`\`
unzip <nombre>.zip -d ~/.claude/skills/
\`\`\`
3. O solo para este proyecto, dentro del repositorio:
\`\`\`
unzip <nombre>.zip -d .claude/skills/
\`\`\`
4. Reinicia Claude Code. La skill se activa sola cuando la tarea coincide con su descripción.`,
  },
  {
    id: 'plugin-claude-code',
    etiqueta: 'Plugin de Claude Code (marketplace)',
    para: 'plugin',
    texto: `Claude Code:
1. Agrega el marketplace (una sola vez):
$ /plugin marketplace add <usuario>/<repositorio>
2. Instala el plugin:
$ /plugin install <plugin>@<marketplace>
3. Reinicia Claude Code si te lo pide y revisa los comandos nuevos con /help.`,
  },
  {
    id: 'mcp',
    etiqueta: 'Servidor MCP (Desktop y Code)',
    para: 'plugin',
    texto: `Claude Desktop:
1. Abre Configuración → Desarrollador → Editar configuración (claude_desktop_config.json).
2. Agrega el servidor dentro de "mcpServers" con el bloque de "Contenido / configuración" de esta ficha.
3. Guarda el archivo y reinicia Claude Desktop.

Claude Code:
1. Agrégalo para todos tus proyectos:
$ claude mcp add <nombre> --scope user -- <comando>
2. O solo para este proyecto (queda en .mcp.json del repositorio):
$ claude mcp add <nombre> --scope project -- <comando>
3. Comprueba que aparece con:
$ claude mcp list`,
  },
]
