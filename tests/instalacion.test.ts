import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analizarRiesgos, parsearInstalacion } from '../src/lib/instalacion.ts'

test('texto plano sin marcas: un paso por bloque separado por líneas en blanco', () => {
  const pasos = parsearInstalacion('Descargar el zip\n\nDescomprimir en la carpeta de skills')
  assert.equal(pasos.length, 2)
  assert.equal(pasos[0].titulo, 'Descargar el zip')
  assert.equal(pasos[0].plataformas, null)
  assert.deepEqual(pasos[0].comandos, [])
})

test('comandos se separan de la descripción y pierden el $ inicial', () => {
  const [paso] = parsearInstalacion('Instalar el plugin\n$ /plugin install ctrlhack@marketplace')
  assert.equal(paso.titulo, 'Instalar el plugin')
  assert.deepEqual(paso.comandos, ['/plugin install ctrlhack@marketplace'])
})

test('bloques de código ``` son comandos', () => {
  const [paso] = parsearInstalacion('Ejecutar\n```bash\nnpx algo\nnpx otro\n```')
  assert.deepEqual(paso.comandos, ['npx algo', 'npx otro'])
})

test('marcas de plataforma limitan los pasos siguientes', () => {
  const pasos = parsearInstalacion(
    'Paso general\n\nClaude Web: subir el zip en Configuración\n\nClaude Code: /plugin install x\n\nGeneral: otro paso común',
  )
  assert.equal(pasos.length, 4)
  assert.equal(pasos[0].plataformas, null)
  assert.deepEqual(pasos[1].plataformas, ['web'])
  assert.deepEqual(pasos[2].plataformas, ['code'])
  assert.equal(pasos[3].plataformas, null)
})

test('una frase que menciona Claude Code sin dos puntos no abre plataforma', () => {
  const pasos = parsearInstalacion('Claude Code permite muchas cosas')
  assert.equal(pasos[0].plataformas, null)
})

test('líneas numeradas abren paso nuevo', () => {
  const pasos = parsearInstalacion('1. Descargar\n2. Copiar la carpeta')
  assert.equal(pasos.length, 2)
  assert.equal(pasos[1].titulo, 'Copiar la carpeta')
})

test('texto vacío no produce pasos', () => {
  assert.deepEqual(parsearInstalacion('   \n\n  '), [])
})

test('avisos de seguridad: scripts, permisos y comandos con privilegios', () => {
  const avisos = analizarRiesgos('Ejecuta install.sh con sudo', '---\nallowed-tools: Bash\n---')
  assert.ok(avisos.some((a) => a.includes('script')))
  assert.ok(avisos.some((a) => a.includes('privilegios')))
  assert.ok(avisos.some((a) => a.includes('permisos')))
})

test('sin riesgos, sin avisos', () => {
  assert.deepEqual(analizarRiesgos('Descargar el zip y descomprimir'), [])
})

test('selector: plataformas declaradas en la ficha + las que nombra el texto', async () => {
  const { opcionesConPasos, PLATAFORMAS_CLAUDE } = await import('../src/lib/instalacion.ts')
  const ids = (o: { id: string }[]) => o.map((x) => x.id)
  const plano = parsearInstalacion('Descarga el zip\n\nSúbelo en Configuración')
  // Texto sin marcas, pero la skill declara claude y claude code: vuelven las tres pestañas.
  assert.deepEqual(ids(opcionesConPasos(plano, PLATAFORMAS_CLAUDE, ['claude', 'claude code'])), ['web', 'desktop', 'code'])
  assert.deepEqual(ids(opcionesConPasos(plano, PLATAFORMAS_CLAUDE, ['Claude Code'])), ['code'])
  // Sin plataformas de Claude ni marcas: sin selector.
  assert.deepEqual(opcionesConPasos(plano, PLATAFORMAS_CLAUDE, ['chatgpt', 'cursor']), [])
  // Las marcas del texto también cuentan.
  const conMarcas = parsearInstalacion('Claude Code: /plugin install x\n\nGeneral: reiniciar')
  assert.deepEqual(ids(opcionesConPasos(conMarcas, PLATAFORMAS_CLAUDE)), ['code'])
})

test('alcance del comando: global, proyecto o desconocido', async () => {
  const { alcanceComando } = await import('../src/lib/instalacion.ts')
  assert.equal(alcanceComando('unzip skill.zip -d ~/.claude/skills/'), 'global')
  assert.equal(alcanceComando('claude mcp add notion --scope user'), 'global')
  assert.equal(alcanceComando('cp -r informe .claude/skills/'), 'proyecto')
  assert.equal(alcanceComando('mkdir -p ./.claude/skills'), 'proyecto')
  assert.equal(alcanceComando('npx -y @notionhq/notion-mcp-server'), null)
})

test('las plantillas de instalación se leen como pasos con plataformas y alcance', async () => {
  const { PLANTILLAS_INSTALACION, opcionesConPasos, PLATAFORMAS_CLAUDE, alcanceComando } = await import('../src/lib/instalacion.ts')
  const skill = PLANTILLAS_INSTALACION.find((t) => t.id === 'skill-claude')!
  const pasos = parsearInstalacion(skill.texto)
  assert.deepEqual(opcionesConPasos(pasos, PLATAFORMAS_CLAUDE).map((o) => o.id), ['web', 'desktop', 'code'])
  const comandos = pasos.flatMap((p) => p.comandos)
  assert.deepEqual(comandos.map(alcanceComando), ['global', 'proyecto'])
  const mcp = parsearInstalacion(PLANTILLAS_INSTALACION.find((t) => t.id === 'mcp')!.texto).flatMap((p) => p.comandos)
  assert.deepEqual(mcp.map(alcanceComando), ['global', 'proyecto', null])
})
