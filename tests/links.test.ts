import { test } from 'node:test'
import assert from 'node:assert/strict'
import { codigoInstagram, embedDe, esCorto, idTikTok, idYouTube, leerOpenGraph, proveedorDe, validarUrl } from '../functions/_lib/links.ts'

const u = (s: string) => validarUrl(s)!

test('validarUrl rechaza IPs, localhost y esquemas raros', () => {
  assert.equal(validarUrl('http://127.0.0.1/x'), null)
  assert.equal(validarUrl('http://localhost:3000'), null)
  assert.equal(validarUrl('http://[::1]/'), null)
  assert.equal(validarUrl('file:///etc/passwd'), null)
  assert.equal(validarUrl('javascript:alert(1)'), null)
  assert.equal(validarUrl('no es url'), null)
  assert.ok(validarUrl('https://www.tiktok.com/@a/video/7234567890123456789'))
})

test('TikTok: proveedor, id y embed', () => {
  const url = u('https://www.tiktok.com/@ctrlhack/video/7234567890123456789?is_from_webapp=1')
  assert.equal(proveedorDe(url), 'tiktok')
  assert.equal(idTikTok(url), '7234567890123456789')
  assert.equal(embedDe('tiktok', url), 'https://www.tiktok.com/player/v1/7234567890123456789?rel=0&description=1')
  assert.ok(esCorto(u('https://vm.tiktok.com/ZMabc123/')))
  assert.ok(esCorto(u('https://www.tiktok.com/t/ZTabc/')))
  assert.ok(!esCorto(url))
})

test('YouTube: watch, shorts y youtu.be', () => {
  assert.equal(idYouTube(u('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10')), 'dQw4w9WgXcQ')
  assert.equal(idYouTube(u('https://youtube.com/shorts/abcDEF12345')), 'abcDEF12345')
  assert.equal(idYouTube(u('https://youtu.be/dQw4w9WgXcQ')), 'dQw4w9WgXcQ')
  assert.equal(embedDe('youtube', u('https://m.youtube.com/watch?v=dQw4w9WgXcQ')), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
  assert.equal(proveedorDe(u('https://youtu.be/x')), 'youtube')
})

test('Instagram: post y reel', () => {
  assert.deepEqual(codigoInstagram(u('https://www.instagram.com/reel/C1a2B3c4D5e/?igsh=x')), { tipo: 'reel', codigo: 'C1a2B3c4D5e' })
  assert.equal(embedDe('instagram', u('https://www.instagram.com/p/C1a2B3c4D5e/')), 'https://www.instagram.com/p/C1a2B3c4D5e/embed/')
  assert.equal(embedDe('instagram', u('https://www.instagram.com/ctrlhack/')), null)
})

test('Open Graph en cualquier orden de atributos y con entidades', () => {
  const html = `<html><head><title>Fallback</title>
    <meta content="Diseño &amp; marca" property="og:title">
    <meta property="og:image" content="/img/portada.jpg" />
    <meta property="og:site_name" content="Behance"></head>`
  const og = leerOpenGraph(html, u('https://www.behance.net/gallery/1'))
  assert.equal(og.titulo, 'Diseño & marca')
  assert.equal(og.imagen, 'https://www.behance.net/img/portada.jpg')
  assert.equal(og.sitio, 'Behance')
  assert.equal(leerOpenGraph('<title>Solo título</title>', u('https://a.com')).titulo, 'Solo título')
})
