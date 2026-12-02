/**
 * Carga inicial de Firestore: los prompts semilla (prompts/*.md) y el/los primeros admins.
 *
 * Contra los emuladores:
 *   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 npm run seed -- --admin tu@gmail.com
 *
 * Contra producción (una sola vez):
 *   1. Consola Firebase → Configuración → Cuentas de servicio → Generar nueva clave privada.
 *      Guarda el JSON FUERA del repo (o con "service-account" en el nombre: está en .gitignore).
 *   2. GOOGLE_APPLICATION_CREDENTIALS=ruta/al.json FIREBASE_PROJECT_ID=tu-proyecto npm run seed -- --admin tu@gmail.com,otra@gmail.com
 *   3. Borra o guarda bien esa clave: da acceso total a la base.
 *
 * Opciones:
 *   --admin a@b.com,c@d.com   correos que quedan como admin
 *   --respetar-estado         mantiene el estado del .md (por defecto todo entra como "borrador")
 *   --solo-miembros           no toca los prompts
 *
 * Es idempotente: si un prompt o miembro ya existe, no lo pisa.
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { leerSemillas } from './build-index.ts'

const args = process.argv.slice(2)
const valor = (flag: string) => {
  const i = args.indexOf(flag)
  return i >= 0 ? args[i + 1] : undefined
}
const admins = (valor('--admin') ?? '')
  .split(',')
  .map((x) => x.trim().toLowerCase())
  .filter(Boolean)
const respetarEstado = args.includes('--respetar-estado')
const soloMiembros = args.includes('--solo-miembros')

const emulador = Boolean(process.env.FIRESTORE_EMULATOR_HOST)
const projectId = emulador ? 'demo-pronting' : process.env.FIREBASE_PROJECT_ID
if (!projectId) {
  console.error('Falta FIREBASE_PROJECT_ID (o FIRESTORE_EMULATOR_HOST para emuladores).')
  process.exit(1)
}

initializeApp(emulador ? { projectId } : { credential: applicationDefault(), projectId })
const db = getFirestore()
const sistema = { uid: 'seed', nombre: 'Migración v1' }

async function main() {
  console.log(`→ Proyecto: ${projectId}${emulador ? ' (emulador)' : ''}`)

  for (const email of admins) {
    const ref = db.doc(`miembros/${email}`)
    if ((await ref.get()).exists) {
      console.log(`  · ${email} ya era miembro (no se cambia)`)
      continue
    }
    await ref.set({ rol: 'admin', nombre: email.split('@')[0], invitadoPor: 'seed', creadoEn: FieldValue.serverTimestamp() })
    console.log(`  ✔ admin ${email}`)
  }

  if (!soloMiembros) {
    const { semillas, errores } = leerSemillas()
    if (errores.length) {
      console.error(`✖ Semillas inválidas:\n  • ${errores.join('\n  • ')}`)
      process.exit(1)
    }
    for (const s of semillas) {
      const ref = db.doc(`prompts/${s.id}`)
      if ((await ref.get()).exists) {
        console.log(`  · ${s.id} ya existe (no se pisa)`)
        continue
      }
      await ref.set({
        ...JSON.parse(JSON.stringify(s.datos)), // quita undefined
        estado: respetarEstado ? s.datos.estado : 'borrador',
        version: 1,
        portada: null,
        creadoPor: sistema,
        actualizadoPor: sistema,
        creadoEn: FieldValue.serverTimestamp(),
        actualizadoEn: FieldValue.serverTimestamp(),
      })
      console.log(`  ✔ prompt ${s.id}`)
    }
  }
  console.log('Listo.')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
