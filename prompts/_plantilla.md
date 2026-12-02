---
# SOLO SEMILLAS: desde la v2 los prompts se crean en la app. Este formato sirve para `npm run seed`.
# categoria: imagen | carrusel | guion | texto  (sale del nombre de la carpeta)
id: mi-prompt                 # kebab-case, igual al nombre de la carpeta
titulo: Título corto y claro
descripcion: Qué produce, en una línea (10–200 caracteres).
tags: [tag1, tag2]
herramientas: [chatgpt]       # dónde se pega: chatgpt, claude, gemini, midjourney, ideogram…
estado: borrador              # borrador → probado → listo
version: 1.0.0                # sube minor si cambias el texto, major si cambias variables
actualizado: 2026-09-25
autor: dash
variables:
  - key: tema                 # se usa como {{tema}} en el cuerpo
    label: Tema
    tipo: texto               # texto | textarea | select | numero
    requerido: true
    ejemplo: café de especialidad
  - key: tono
    label: Tono
    tipo: select
    opciones: [cercano, profesional, irreverente]
    default: cercano
---

Cuerpo del prompt. Usa {{tema}} y {{tono}} donde vayan los datos.

<!-- parte: Segunda parte (opcional) -->
Si el flujo tiene varios pasos (ej. carrusel), sepáralos con marcadores "parte".
Cada parte se copia por separado en la app.

<!-- notas -->
Notas internas (no se copian): qué funcionó, qué falla, modelo en el que rinde mejor.
Pon capturas del resultado en ./ejemplos/*.png
