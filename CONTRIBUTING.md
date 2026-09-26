# Cómo agregar un prompt

1. Copia `prompts/_plantilla.md` a `prompts/<categoria>/<id>/prompt.md` (`id` en kebab-case, igual a la carpeta).
2. Llena el frontmatter y escribe el cuerpo usando `{{variables}}`.
3. Si ya lo probaste, pon 1–3 capturas del resultado en `ejemplos/`.
4. `npm run check` → rama `prompt/<id>` → PR para que lo revise el otro.

## Estados

- **borrador**: escrito, no probado.
- **probado**: dio buen resultado al menos 3 veces con datos distintos.
- **listo**: probado y con ejemplos. Es lo que se usa sin pensar.

## Versionado

- Cambias redacción → sube minor (`1.1.0`).
- Cambias, agregas o quitas variables → sube major (`2.0.0`): los valores guardados pueden dejar de coincidir.
- Siempre actualiza `actualizado`.

## Checklist de un buen prompt

- [ ] **Rol + tarea + contexto** en las primeras 2 líneas.
- [ ] **Formato de salida explícito** (tabla, secciones, longitud). Es lo que más mejora el resultado.
- [ ] **Restricciones negativas** ("no inventes", "no cambies el sentido", "evitar: marcas de agua").
- [ ] Solo las variables que de verdad cambian entre usos. Lo demás, fijo y bien escrito.
- [ ] `default` en todo lo que tenga un valor razonable, para que se pueda copiar rápido.
- [ ] Para imágenes: sujeto, escena, luz, cámara, estética, formato y "evitar", en ese orden.
- [ ] Para multiparte: cada paso tiene que funcionar pegado solo, en la misma conversación.
- [ ] Nada de datos de clientes escritos dentro del prompt: van en variables.
- [ ] Notas: en qué herramienta rinde mejor y qué falla.
