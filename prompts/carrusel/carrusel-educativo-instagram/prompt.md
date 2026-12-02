---
id: carrusel-educativo-instagram
titulo: Carrusel educativo para Instagram
descripcion: Flujo en 3 pasos (guion de slides, estilo visual fijo, imagen por slide) para carruseles coherentes.
tags: [instagram, linkedin, carrusel, educativo]
herramientas: [claude, chatgpt, gemini]
estado: probado
version: 1.0.0
actualizado: 2026-09-25
autor: dash
variables:
  - key: tema
    label: Tema del carrusel
    tipo: texto
    requerido: true
    ejemplo: 5 errores al lanzar una landing page
  - key: audiencia
    label: Audiencia
    tipo: texto
    requerido: true
    ejemplo: emprendedores de La Paz que venden por Instagram
  - key: slides
    label: Número de slides
    tipo: numero
    default: 7
  - key: marca
    label: Marca / cuenta
    tipo: texto
    ejemplo: CTRLHACK
  - key: estilo
    label: Estilo visual
    tipo: textarea
    default: minimalista editorial, fondo sólido oscuro, un color de acento, mucho espacio negativo, tipografía sans-serif grande
  - key: cta
    label: Llamado a la acción final
    tipo: texto
    default: Guarda este post y síguenos para más
  - key: numero_slide
    label: (Paso 3) Número de slide a generar
    tipo: numero
    default: 1
  - key: texto_slide
    label: (Paso 3) Texto exacto de esa slide
    tipo: textarea
    requerido: true
    ayuda: Pégalo desde la tabla del paso 1.
---

<!-- parte: 1 · Guion de slides -->
Eres estratega de contenido para redes. Escribe un carrusel de {{slides}} slides sobre "{{tema}}" para {{audiencia}}, publicado por {{marca}}.

Reglas:
- Slide 1 = gancho: una promesa o tensión concreta en máximo 8 palabras. Nada de "En este post…".
- Slides intermedias: una sola idea por slide, título de máximo 6 palabras + apoyo de máximo 20 palabras. Usa ejemplos concretos del contexto de la audiencia.
- Penúltima slide: resumen en una línea.
- Última slide: {{cta}}.
- Lenguaje simple, en español, sin emojis de relleno.

Entrega:
1. Una tabla con columnas: N° | Título | Texto de apoyo | Idea visual (qué se ve, en 1 línea).
2. El caption del post (máx. 120 palabras) con 3–5 hashtags específicos.

<!-- parte: 2 · Estilo visual fijo -->
Vamos a generar un carrusel de {{slides}} imágenes que deben verse como una sola serie. Antes de generar nada, define y memoriza esta guía de estilo y aplícala idéntica en cada imagen que te pida después:

- Estilo: {{estilo}}.
- Formato: 4:5 vertical (1080×1350).
- Rejilla: margen de seguridad del 8 % en todos los bordes; título en el tercio superior, ilustración o elemento visual en el centro, número de slide pequeño abajo a la derecha ("1/{{slides}}").
- Tipografía: la misma familia y tamaño relativo en todas las slides; el texto se escribe EXACTAMENTE como te lo dé, sin corregirlo ni traducirlo.
- Marca: "{{marca}}" pequeño abajo a la izquierda.

Responde solo "Estilo fijado" y un resumen de la guía en 5 viñetas. No generes imágenes todavía.

<!-- parte: 3 · Imagen de una slide -->
Genera la slide {{numero_slide}} de {{slides}} aplicando exactamente la guía de estilo fijada.

Texto exacto de la slide:
"""
{{texto_slide}}
"""

Mantén colores, tipografía, márgenes y posición de elementos idénticos a las slides anteriores. No agregues texto que no esté arriba.

<!-- notas -->
- El paso 1 va a un LLM de texto; los pasos 2 y 3 al generador de imágenes, en la MISMA conversación para que mantenga el estilo.
- Si el modelo mete errores en el texto, deja la imagen sin texto y pon el texto en Canva/Figma (más fiable).
