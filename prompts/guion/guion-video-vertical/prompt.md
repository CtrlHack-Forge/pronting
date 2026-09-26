---
id: guion-video-vertical
titulo: Guion para video vertical (Reel / TikTok / Short)
descripcion: Guion con gancho, retención y lista de planos, listo para grabar en un día.
tags: [reels, tiktok, shorts, video, guion]
herramientas: [claude, chatgpt]
estado: probado
version: 1.0.0
actualizado: 2026-09-25
autor: dash
variables:
  - key: tema
    label: Tema / idea del video
    tipo: textarea
    requerido: true
    ejemplo: cómo una cafetería de Sopocachi duplicó pedidos con un menú QR
  - key: objetivo
    label: Objetivo
    tipo: select
    opciones: [educar, vender un producto/servicio, entretener, generar seguidores]
    default: educar
  - key: duracion
    label: Duración (segundos)
    tipo: numero
    default: 45
  - key: formato
    label: Formato de grabación
    tipo: select
    opciones:
      - persona hablando a cámara
      - voz en off sobre tomas de apoyo (b-roll)
      - mixto (cámara + b-roll)
      - solo texto en pantalla y música
    default: mixto (cámara + b-roll)
  - key: recursos
    label: Recursos disponibles
    tipo: texto
    default: celular, luz natural, una persona
  - key: tono
    label: Tono
    tipo: select
    opciones: [cercano y directo, sarcástico e ingenioso, inspirador, técnico pero claro]
    default: cercano y directo
---

Actúa como director y guionista de contenido vertical para redes, con criterio cinematográfico (encuadre, ritmo, montaje) pero pensando en que se graba con {{recursos}}.

Escribe el guion de un video de {{duracion}} segundos sobre: {{tema}}.
Objetivo: {{objetivo}}. Formato: {{formato}}. Tono: {{tono}}. Idioma: español neutro con naturalidad latinoamericana.

Estructura obligatoria:
1. Gancho (0–3 s): una frase o imagen que genere curiosidad o tensión. Da 3 alternativas y marca la más fuerte.
2. Desarrollo: bloques de 5–8 s, cada uno con un cambio visual (plano, texto o ritmo) para sostener la retención.
3. Giro o prueba: un dato, antes/después o demostración concreta.
4. Cierre + CTA alineado al objetivo, en menos de 5 s.

Entrega en este formato:

**Tabla de guion**: Tiempo | Plano (tipo y encuadre) | Acción en cámara | Texto dicho (voz) | Texto en pantalla | Sonido/música.

**Lista de planos a grabar** agrupada por locación, para grabar todo en una sola sesión.

**Caption** (máx. 80 palabras) + 3 hashtags específicos.

Reglas: el texto dicho debe caber en la duración (~2,5 palabras por segundo). Nada de introducciones tipo "Hola, bienvenidos". Cada línea debe ganarse su lugar.

<!-- notas -->
- Si el resultado sale largo, pide: "Recorta a {{duracion}} s reales contando palabras".
- Rinde mejor en Claude para tono sarcástico; ChatGPT para variantes rápidas de gancho.
