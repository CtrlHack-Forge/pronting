# Cómo trabajar en Pronting

## Agregar o editar un prompt
Desde la app: **+ Nuevo** o **Editar** en el detalle. Ya no hace falta tocar archivos ni hacer commit.

1. Escribe los pasos usando `{{variable}}` donde va un dato que cambia.
2. El editor detecta las variables usadas y no declaradas: botón **Agregar detectadas**.
3. Guarda. Luego, en el detalle, sube capturas del resultado o pega links de referencia.

## Skills y plugins
- **+ Nuevo → Skill / Plugin.** Propio = lo hicieron ustedes (pega el SKILL.md o la config en "Contenido"). De terceros = ficha + enlace oficial.
- Llena siempre **para qué sirve** y **cómo se usa**: es lo que lee alguien que nunca lo vio.
- Después de guardar, en la ficha: **Adjuntar archivo** para el paquete descargable (.zip, .skill…) y capturas o videos de cómo se ve funcionando.
- En el editor de un prompt, sección **Necesita**, marca las skills/plugins que requiere. Aparecen como chips en el prompt y la ficha muestra "Prompts que lo usan".

## Estados
- **Borrador**: escrito, no probado.
- **Probado**: dio buen resultado al menos 3 veces con datos distintos.
- **Listo**: probado y con ejemplos subidos. Es lo que se usa sin pensar.

## Checklist de un buen prompt
- [ ] **Rol + tarea + contexto** en las primeras 2 líneas.
- [ ] **Formato de salida explícito** (tabla, secciones, longitud). Es lo que más mejora el resultado.
- [ ] **Restricciones negativas** ("no inventes", "no cambies el sentido", "evitar: marcas de agua").
- [ ] Solo las variables que de verdad cambian entre usos. Lo demás, fijo y bien escrito.
- [ ] Valor por defecto en todo lo que tenga uno razonable, para copiar rápido.
- [ ] Imágenes: sujeto, escena, luz, cámara, estética, formato y "evitar", en ese orden.
- [ ] Varios pasos: cada paso tiene que funcionar pegado solo, en la misma conversación.
- [ ] Nada de datos de clientes escritos dentro del prompt: van en variables.
- [ ] Notas: en qué herramienta rinde mejor y qué falla.

## Referencias
- Sube **resultados reales** (lo que generó el prompt) para justificar "Listo".
- Pega **links de referencia** (TikTok, YouTube, Instagram, Behance…) con una nota de *por qué* sirven: "el ritmo del gancho", "la paleta".
- La primera imagen subida queda de portada; se cambia con **Usar de portada**.

## Código
Rama por cambio (`feat/…`, `fix/…`), Conventional Commits, PR revisado por el otro socio. Antes del PR: `npm run check` y `npm run build`; si tocaste `firestore.rules`, `npm run test:reglas`.
