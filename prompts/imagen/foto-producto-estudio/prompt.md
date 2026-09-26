---
id: foto-producto-estudio
titulo: Foto de producto en estudio
descripcion: Fotografía comercial de producto lista para e-commerce o redes, con luz y encuadre controlados.
tags: [producto, e-commerce, fotografia, redes]
herramientas: [chatgpt, gemini, midjourney]
estado: probado
version: 1.0.0
actualizado: 2026-09-25
autor: dash
variables:
  - key: producto
    label: Producto (qué es y cómo se ve)
    tipo: textarea
    requerido: true
    ejemplo: botella de vidrio ámbar de cold brew, etiqueta kraft minimalista, tapa negra mate
  - key: superficie
    label: Superficie / fondo
    tipo: texto
    default: bloque de piedra gris claro sobre fondo sin costura beige
  - key: luz
    label: Estilo de luz
    tipo: select
    opciones:
      - luz suave difusa de ventana lateral, sombras largas y suaves
      - luz dura de mediodía, sombras marcadas y contraste alto
      - clave baja con un solo rim light, fondo casi negro
      - luz de estudio blanca envolvente, sin sombras duras
    default: luz suave difusa de ventana lateral, sombras largas y suaves
  - key: props
    label: Elementos de apoyo
    tipo: texto
    default: granos de café dispersos y una hoja verde
  - key: formato
    label: Formato
    tipo: select
    opciones: ["1:1", "4:5", "9:16", "16:9"]
    default: "4:5"
---

Fotografía comercial de producto, hiperrealista.

Sujeto: {{producto}}. El producto es el protagonista absoluto, centrado ligeramente por debajo del tercio superior, nítido de borde a borde, con la etiqueta perfectamente legible y sin deformaciones.

Escena: {{superficie}}. Elementos de apoyo discretos y fuera de foco parcial: {{props}}. Nada compite con el producto.

Iluminación: {{luz}}. Reflejos realistas en el material, sin brillos quemados.

Cámara: lente 100 mm macro, f/5.6, perspectiva a la altura del producto, profundidad de campo que mantiene el producto entero enfocado y difumina suavemente el fondo.

Estética: editorial de marca premium, paleta coherente con el producto, gradación de color natural, sin filtros exagerados.

Formato: {{formato}}.

Evitar: texto añadido, marcas de agua, manos, logotipos inventados, duplicar el producto, proporciones irreales.

<!-- notas -->
- Si la etiqueta sale deformada, describe el texto real de la etiqueta en "producto" entre comillas.
- En Midjourney agrega al final: --ar {{formato}} --style raw (y quita la línea "Formato:").
