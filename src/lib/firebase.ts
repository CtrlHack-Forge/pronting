import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

/**
 * La configuración web de Firebase NO es secreta (va en el navegador de todos modos).
 * La seguridad real está en firestore.rules. Valores en .env (ver .env.example).
 */
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const configurado = Boolean(config.apiKey && config.projectId)
export const usaEmuladores = import.meta.env.VITE_USE_EMULATORS === '1'

const app = initializeApp(
  configurado ? config : { apiKey: 'demo', projectId: 'demo-pronting', authDomain: 'demo-pronting.firebaseapp.com' },
)

export const auth = getAuth(app)
export const db = initializeFirestore(app, {
  // Firestore rechaza campos undefined: los opcionales de las variables se omiten solos.
  ignoreUndefinedProperties: true,
  // Caché local: el catálogo abre al instante y funciona con mala conexión.
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

if (usaEmuladores) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}
