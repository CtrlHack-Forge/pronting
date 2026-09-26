---
id: correccion-de-estilo
titulo: Corrección de estilo sin cambiar el sentido
descripcion: Corrige ortografía, gramática, puntuación y fluidez respetando contenido, voz e intención del autor.
tags: [correccion, ortografia, apa7, edicion]
herramientas: [claude, chatgpt, gemini]
estado: listo
version: 1.0.0
actualizado: 2026-09-25
autor: dash
variables:
  - key: texto
    label: Texto a corregir
    tipo: textarea
    requerido: true
  - key: registro
    label: Tipo de texto
    tipo: select
    opciones:
      - detectar automáticamente
      - creativo / narrativo
      - formal académico (APA 7)
      - profesional (correo, propuesta, informe)
      - redes sociales
    default: detectar automáticamente
  - key: variante
    label: Variante del español
    tipo: select
    opciones: [español de Bolivia / latinoamericano, español neutro, español de España]
    default: español de Bolivia / latinoamericano
---

Actúa como editor de estilo profesional en {{variante}}.

Tarea: corrige el texto de abajo. Tipo de texto: {{registro}}.

Corrige:
- Ortografía, tildes, gramática y concordancia.
- Puntuación y fluidez (frases confusas, repeticiones evidentes, conectores).
- Si es académico: adecúa a APA 7 (registro impersonal, citas y referencias con formato APA 7, sin inventar fuentes).

No hagas:
- No cambies el contenido, los argumentos, los datos ni la intención.
- No cambies la voz del autor: si es creativo, respeta el ritmo, las metáforas y las licencias estilísticas deliberadas.
- No agregues ideas ni resumas.

Entrega exactamente, en este orden:
1. **Tipo de texto detectado:** una línea.
2. **Texto corregido:** completo, listo para copiar, sin comentarios intercalados.
3. **Cambios principales:** máximo 6 viñetas breves (tipo de cambio + ejemplo). Omite cambios triviales repetidos.

Texto:
"""
{{texto}}
"""
