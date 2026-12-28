'use strict'
const $ = (id) => document.getElementById(id)
function el(tag, cls = '', text = '') {
  const e = document.createElement(tag)
  e.className = cls
  e.textContent = text
  return e
}
const btn = (text, run, cls = '') => {
  let b = el('button', cls, text)
  b.type = 'button'
  b.onclick = run
  return b
}
const size = (n) => {
  let i = Math.min(4, Math.floor(Math.log(Math.max(1, n)) / Math.log(1024)))
  return +(n / 1024 ** i).toFixed(1) + ' ' + [t('B'), t('KiB'), t('MiB'), t('GiB'), t('TiB')][i]
}
const media = (a) => /^(image|video)\//.test(a.type)
const photos = (c) => c.files.map((a, i) => (media(a) ? i : -1)).filter((i) => i >= 0)
const ordinary = (c) => c.files.some((a) => !media(a))
const path = (c, i, method = 'view') => '/' + method + '/' + c.id + '/' + (c.files[i].slot ?? i)
let reconnecting = false
let limits
let all = [],
  filter = 'all',
  selected = [],
  opened,
  idx = 0,
  signature = null,
  busy = false
async function api(url, post = false, headers = {}, body) {
  const r = await fetch(url, {
    method: post ? 'POST' : 'GET',
    body,
    headers: { 'X-Board': '1', ...headers },
  })
  if (r.status === 401 && url != '/login') {
    if (url === '/cards' && !$('connect').hidden && !reconnecting) {
      reconnecting = true
      try {
        await init()
      } finally {
        reconnecting = false
      }
      return null
    }
    lock()
    throw Error(t('Code required'))
  }
  const data = await r.json()
  if (!r.ok) throw Error(t(data.error))
  return data
}
function lock() {
  $('board').hidden = true
  for (let d of document.querySelectorAll('dialog[open]')) d.close()
  $('pin').value = ''
  $('why').textContent = ''
  $('login').showModal()
}
async function init() {
  setupLanguage()
  try {
    const info = await api('/info')
    limits = info.limits
    $('limitInfo').textContent = limitLabel()
    $('connect').hidden = !info.local
    $('logout').hidden = info.local
    if (info.local) {
      $('code').textContent = info.pin
      $('url').textContent = info.origin
      $('qr').src = '/qr'
      if (!info.auth) await api('/login', true, { 'X-Pin': info.pin })
    } else if (!info.auth) return lock()
    $('board').hidden = false
    await reload(true)
  } catch (e) {
    if ($('board').hidden && !$('login').open) lock()
    $('why').textContent = e.message
  }
}
$('login').oncancel = (e) => e.preventDefault()
$('enter').onsubmit = async (e) => {
  e.preventDefault()
  try {
    await api('/login', true, { 'X-Pin': $('pin').value, 'X-Remember': '1' })
    $('login').close()
    $('board').hidden = false
    await reload(true)
  } catch (e) {
    $('why').textContent = e.message
  }
}
$('forget').onclick = async () => {
  if (!confirm(t('Other devices will need to sign in again. Continue?'))) return
  try {
    await api('/forget', true)
    $('forget').textContent = t('Devices signed out')
  } catch (e) {
    $('forget').textContent = e.message
  }
}
$('logout').onclick = async () => {
  await api('/logout', true)
  location.reload()
}
$('connect').onclick = () => $('pair').showModal()
document.querySelectorAll('.close').forEach((b) => (b.onclick = () => b.closest('dialog').close()))
function asset(c, i, full = false) {
  let a = c.files[i],
    v = a.type.startsWith('video'),
    node = el(v ? 'video' : 'img')
  if (v) {
    node.controls = full
    node.preload = 'metadata'
    node.playsInline = true
    node.muted = !full
  } else {
    node.alt = a.name
    node.loading = full ? 'eager' : 'lazy'
    node.draggable = false
  }
  node.src = path(c, i) + (v && !full ? '#t=0.1' : '')
  node.onerror = () => {
    if (node.isConnected)
      node.replaceWith(el('p', '', t('Preview unavailable. Download the original.')))
  }
  return node
}
function link(text, href, download = false) {
  const a = el('a', '', text)
  a.href = href
  if (download) a.download = download
  else {
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
  }
  return a
}
function actions(c, current) {
  const box = el('div', 'actions')
  const files = c.files.map((a, i) => (!media(a) ? i : -1)).filter((i) => i >= 0)
  function download(i, label) {
    const a = c.files[i],
      l = link(label + ' · ' + size(a.size), path(c, i, 'save'), a.name)
    l.title = a.name
    box.append(l)
  }
  for (let i of files) download(i, files.length > 1 ? '↓ ' + c.files[i].name : t('Download'))
  if (c.link) box.append(link(t('Open link'), c.link))
  if (current != null)
    download(current, c.files[current].type.startsWith('image') ? t('↓ Photo') : t('↓ Video'))
  else if (!files.length && photos(c).length === 1) download(photos(c)[0], t('Download'))
  if (box.firstChild) box.firstChild.classList.add('white')
  return box
}
function formatOf(a) {
  const ext = a.name.match(/\.([^./]{1,10})$/)
  return ext ? ext[1].toUpperCase() : t('File')
}
function labelOf(c) {
  if (isAlbum(c)) return t('Album · ') + c.files.length
  const main = c.files.find((a) => !media(a)) || c.files[0]
  if (!main) return c.link ? t('Link') : t('Note')
  return formatOf(main)
}
function card(c) {
  const article = el('article'),
    items = photos(c),
    first = items[0],
    file = c.files.find((a) => !media(a))
  article.tabIndex = 0
  article.setAttribute('role', 'button')
  article.setAttribute('aria-label', t('Open card ') + c.title)
  article.onclick = () => openProduct(c)
  article.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openProduct(c)
    }
  }
  if (items.length) {
    article.classList.add('visual')
    const cover = el('div', 'cover')
    cover.append(asset(c, first))
    if (c.files[first].type.startsWith('video')) cover.append(el('span', 'play', '▶'))
    if (items.length > 1) cover.append(el('span', 'badge', '1 / ' + items.length))
    article.append(cover)
  } else if (file || c.link) {
    const cover = el('div', 'cover placeholder')
    cover.append(
      el('span', 'format', file ? formatOf(file) : new URL(c.link).hostname.replace(/^www\./, '')),
    )
    article.append(cover)
  }
  const details = el('div', 'details')
  details.append(el('span', 'formatLabel', labelOf(c)), el('h3', '', c.title))
  if (c.desc) details.append(el('p', '', c.desc))
  article.append(details)
  return article
}
let product = null,
  position = 0
function openProduct(c) {
  product = c
  position = 0
  const items = photos(c),
    single = items.length < 2
  $('gallery').hidden = !items.length
  $('product').classList.toggle('plain', !items.length)
  $('thumbnails').hidden = $('backShot').hidden = $('nextShot').hidden = single
  $('productFormat').textContent =
    labelOf(c) +
    '  ·  ' +
    new Date(c.date).toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  $('productTitle').textContent = c.title
  $('productDescription').textContent = c.desc
  $('productLink').replaceChildren()
  if (c.link) {
    const host = new URL(c.link).hostname.replace(/^www\./, '')
    const a = link(host + ' ↗', c.link)
    a.title = c.link
    $('productLink').append(a)
  }
  $('thumbnails').replaceChildren(
    ...(single
      ? []
      : items.map((i, n) => {
          const thumb = btn('', () => selectShot(n))
          thumb.setAttribute('aria-label', t('Slide ') + (n + 1))
          thumb.append(asset(c, i))
          return thumb
        })),
  )
  $('product').showModal()
  $('product').scrollTop = 0
  selectShot(0)
}
function selectShot(n) {
  const c = product,
    items = photos(c)
  position = items.length ? (n + items.length) % items.length : 0
  const i = items[position]
  $('removeItem').hidden = i == null || c.files.length < 2
  $('removeItem').textContent =
    i != null && c.files[i].type.startsWith('video') ? t('Remove video') : t('Remove photo')
  $('removeCard').textContent = isAlbum(c) ? t('Delete album') : t('Delete card')
  if (items.length) {
    const image = asset(c, i, true)
    if (image.tagName === 'IMG') image.onclick = () => enlarge(false)
    $('shot').replaceChildren(image)
    const strip = $('thumbnails')
    Array.from(strip.children).forEach((b, j) => b.classList.toggle('on', j === position))
    const current = strip.children[position]
    if (current)
      strip.scrollLeft =
        current.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + current.offsetWidth / 2
  }
  const box = $('downloads')
  box.replaceChildren()
  const list = c.files.map((a, k) => (media(a) ? -1 : k)).filter((k) => k >= 0)
  if (items.length) list.push(i)
  for (const k of list) {
    const a = c.files[k],
      download = link('', path(c, k, 'save'), a.name)
    const text = el('span', 'downloadText')
    text.append(el('b', '', a.name), el('small', '', size(a.size)))
    download.append(text, el('span', 'downloadWord', t('Download ↓')))
    download.title = t('Download ') + a.name
    box.append(download)
  }
}
$('backShot').onclick = () => selectShot(position - 1)
$('nextShot').onclick = () => selectShot(position + 1)
$('product').onclose = () => {
  $('shot').replaceChildren()
  $('thumbnails').replaceChildren()
  $('downloads').replaceChildren()
  product = null
}
$('editCard').onclick = () => {
  $('shot').querySelector('video')?.pause()
  $('cardName').value = product.title
  $('cardDesc').value = product.desc
  $('editProblem').textContent = ''
  $('editDetails').showModal()
  $('cardName').select()
}
$('cancelEdit').onclick = () => $('editDetails').close()
$('editDetails').oncancel = (e) => {
  if ($('saveEdit').disabled) e.preventDefault()
}
$('detailsForm').onsubmit = async (e) => {
  e.preventDefault()
  const c = product,
    title = $('cardName').value.trim(),
    desc = $('cardDesc').value.trim()
  if (!c || $('saveEdit').disabled) return
  if (!title) {
    $('editProblem').textContent = t('Enter a title')
    $('cardName').focus()
    return
  }
  const controls = $('editDetails').querySelectorAll('button, input, textarea')
  controls.forEach((element) => (element.disabled = true))
  $('editProblem').textContent = ''
  try {
    const saved = await api(
      '/edit/' + c.id,
      true,
      { 'Content-Type': 'application/json' },
      JSON.stringify({ title, desc, revision: c.revision }),
    )
    Object.assign(c, saved)
    const listed = all.find((item) => item.id === c.id)
    if (listed) Object.assign(listed, saved)
    $('productTitle').textContent = c.title
    $('productDescription').textContent = c.desc
    $('editDetails').close()
    draw()
  } catch (error) {
    $('editProblem').textContent = error.message
  } finally {
    controls.forEach((element) => (element.disabled = false))
  }
}
let enteredFullscreen = false,
  lastTap = null,
  tapTimer = 0
function enlarge(full) {
  if (!product) return
  $('shot').querySelector('video')?.pause()
  show(product, position)
  if (full) wide(true)
}
function wide(on) {
  clearTimeout(tapTimer)
  lastTap = null
  $('viewer').classList.remove('clean')
  $('viewer').classList.toggle('wide', on)
  $('expandViewer').title = on ? t('Exit full screen') : t('Full screen')
  $('expandViewer').setAttribute('aria-label', $('expandViewer').title)
  if (!on) {
    if (enteredFullscreen && document.fullscreenElement) document.exitFullscreen().catch(() => {})
    enteredFullscreen = false
    return
  }
  if (document.fullscreenEnabled && !document.fullscreenElement) {
    document.documentElement
      .requestFullscreen()
      .then(() => {
        enteredFullscreen = true
        if (!$('viewer').open || !$('viewer').classList.contains('wide')) wide(false)
      })
      .catch(() => {})
  }
}
$('enlarge').onclick = () => enlarge(true)
$('expandViewer').onclick = () => wide(!$('viewer').classList.contains('wide'))
$('viewer').oncancel = (e) => {
  if ($('viewer').classList.contains('wide')) {
    e.preventDefault()
    wide(false)
  }
}
document.addEventListener('fullscreenchange', () => {
  if (enteredFullscreen && !document.fullscreenElement) wide(false)
})

function draw() {
  const q = $('query').value.trim().toLowerCase()
  const arr = all.filter(
    (c) =>
      (filter === 'all' ||
        (filter === 'link' && c.link) ||
        (filter === 'file' && ordinary(c)) ||
        (filter === 'media' && photos(c).length) ||
        (filter === 'note' && !c.files.length && !c.link)) &&
      [c.title, c.desc, c.link, ...c.files.map((f) => f.name)].join(' ').toLowerCase().includes(q),
  )
  $('albums').hidden = filter !== 'media'
  if (filter === 'media' && albumsOnly) {
    for (let i = arr.length - 1; i >= 0; i--) if (!isAlbum(arr[i])) arr.splice(i, 1)
  }
  $('feed').replaceChildren(...arr.map(card))
  $('empty').hidden = !!(all.length || q || filter !== 'all')
  $('none').hidden = !!arr.length || !$('empty').hidden
}
async function reload(force = false) {
  try {
    const response = await api('/cards'),
      sig = JSON.stringify(response)
    if (!response) return
    if (sig !== signature || force) {
      signature = sig
      all = response
      draw()
    }
    $('status').classList.remove('off')
    $('status').textContent = t('Local network  ·  ') + location.hostname
  } catch (e) {
    $('status').classList.add('off')
    $('status').textContent = t('Connection lost')
  }
}
$('refresh').onclick = () => {
  $('refresh').classList.add('spin')
  setTimeout(() => $('refresh').classList.remove('spin'), 580)
  reload(true)
}
function layout(list) {
  $('feed').classList.toggle('list', list)
  const icons = $('layout').querySelectorAll('svg')
  icons[0].toggleAttribute('hidden', list)
  icons[1].toggleAttribute('hidden', !list)
  $('layout').title = list ? t('Grid view') : t('List view')
  $('layout').setAttribute('aria-label', $('layout').title)
  try {
    localStorage.setItem('catdrop:layout', list ? 'list' : 'grid')
  } catch {}
}
$('layout').onclick = () => layout(!$('feed').classList.contains('list'))
try {
  if (localStorage.getItem('catdrop:layout') === 'list') layout(true)
} catch {}
setInterval(() => {
  if (!document.hidden && !$('board').hidden && !document.querySelector('dialog[open]')) reload()
}, 6000)
function choose(value) {
  filter = value
  document.querySelectorAll('nav button[data-filter]').forEach((b) => {
    const active = b.dataset.filter === value
    b.classList.toggle('on', active)
    b.setAttribute('aria-pressed', String(active))
  })
  draw()
  $('feed').scrollTop = 0
}
document
  .querySelectorAll('nav button[data-filter]')
  .forEach((b) => (b.onclick = () => choose(b.dataset.filter)))
$('search').onclick = () => {
  const q = $('query')
  q.hidden = !q.hidden
  $('search').setAttribute('aria-expanded', String(!q.hidden))
  if (q.hidden) {
    q.value = ''
    draw()
  } else q.focus()
}
$('reset').onclick = () => {
  $('query').value = ''
  choose('all')
}
$('query').onkeydown = (e) => {
  if (e.key === 'Escape') $('search').click()
}
$('query').oninput = draw
function show(c, index) {
  opened = c
  const items = photos(c)
  $('caption').textContent = c.title
  $('strip').replaceChildren(
    ...items.map((i, n) => {
      let b = btn('', () => slide(n))
      b.setAttribute('aria-label', t('Slide ') + (n + 1))
      b.append(asset(c, i))
      return b
    }),
  )
  $('next').hidden = $('prev').hidden = $('strip').hidden = items.length < 2
  $('viewer').showModal()
  slide(index)
}
function slide(n) {
  clearTimeout(tapTimer)
  lastTap = null
  const c = opened,
    items = photos(c)
  idx = (n + items.length) % items.length
  const i = items[idx]
  $('count').textContent = idx + 1 + ' / ' + items.length
  $('media').replaceChildren(asset(c, i, true))
  Array.from($('strip').children).forEach((b, j) => b.classList.toggle('on', j === idx))
  const b = $('strip').children[idx]
  $('strip').scrollLeft = b.offsetLeft - $('strip').offsetLeft - $('strip').clientWidth / 2 + 34
  $('bottom').replaceChildren(actions(c, i))
}
$('prev').onclick = () => slide(idx - 1)
$('next').onclick = () => slide(idx + 1)
$('media').onclick = (e) => {
  if (e.target.tagName !== 'IMG') return
  const now = Date.now()
  if (
    e.detail === 2 ||
    (lastTap &&
      now - lastTap.time < 360 &&
      Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 32)
  ) {
    wide(!$('viewer').classList.contains('wide'))
    return
  }
  lastTap = { time: now, x: e.clientX, y: e.clientY }
  clearTimeout(tapTimer)
  if ($('viewer').classList.contains('wide'))
    tapTimer = setTimeout(() => $('viewer').classList.toggle('clean'), 370)
}
$('viewer').onkeydown = () => $('viewer').classList.remove('clean')
$('viewer').onclose = () => {
  $('viewer').classList.remove('clean')
  $('media').replaceChildren()
  $('strip').replaceChildren()
  opened = null
  if (product && $('product').open && position !== idx) selectShot(idx)
  wide(false)
}
document.addEventListener('keydown', (e) => {
  if (
    $('editDetails').open ||
    e.target.tagName === 'VIDEO' ||
    !['ArrowLeft', 'ArrowRight'].includes(e.key)
  )
    return
  const delta = e.key === 'ArrowRight' ? 1 : -1
  if ($('viewer').open) {
    e.preventDefault()
    slide(idx + delta)
  } else if (product && $('product').open && photos(product).length) {
    e.preventDefault()
    selectShot(position + delta)
  }
})
function swipe(node, move) {
  let from
  node.addEventListener(
    'touchstart',
    (e) => {
      from = e.touches.length === 1 ? e.touches[0] : null
    },
    { passive: true },
  )
  node.addEventListener(
    'touchend',
    (e) => {
      if (!from || e.touches.length || window.visualViewport?.scale > 1.05) return
      const t = e.changedTouches[0],
        x = t.clientX - from.clientX,
        y = t.clientY - from.clientY
      from = null
      if (Math.abs(x) > 42 && Math.abs(x) > 1.4 * Math.abs(y)) move(x < 0 ? 1 : -1)
    },
    { passive: true },
  )
}
swipe($('media'), (d) => slide(idx + d))
swipe($('shot'), (d) => selectShot(position + d))

let album = false,
  albumsOnly = false
function isAlbum(c) {
  return c.album || (!ordinary(c) && photos(c).length >= 2 && !c.link)
}
function editAlbum(value) {
  album = value
  $('editTitle').textContent = value ? t('New album') : t('New card')
  $('chooseLabel').textContent = value
    ? t('Choose photos and videos')
    : t('Photos, videos and files')
  $('files').accept = value
    ? 'image/png,image/jpeg,image/gif,image/webp,image/avif,video/mp4,video/webm,video/quicktime'
    : ''
  $('library').hidden = !value
  $('library').disabled = !all.some((c) => photos(c).length)
  $('submit').textContent = value ? t('Create album') : t('Add to board')
  $('problem').textContent = ''
}
$('onlyAlbums').onclick = () => {
  albumsOnly = !albumsOnly
  $('onlyAlbums').setAttribute('aria-pressed', String(albumsOnly))
  draw()
}
$('newAlbum').onclick = () => {
  editAlbum(true)
  $('editor').showModal()
}
$('add').onclick = () => {
  editAlbum(false)
  $('editor').showModal()
}
$('first').onclick = () => $('files').click()
let blobs = []
const isVideoFile = (a) => a.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(a.name)
// Read container headers and metadata only. Never decode or rebuild the media streams.
const hasMovieTags = (file) =>
  !file.source &&
  (/\.(mov|mp4|m4v)$/i.test(file.name) || /^(video\/(mp4|quicktime|x-m4v))$/i.test(file.type))
async function withoutMovieLocation(file) {
  const ranges = []
  let budget = 8192,
    foundMovie = false,
    scrubBytes = 0
  function valid(ok) {
    if (!ok) throw new Error('Invalid or unsupported movie metadata')
  }
  async function read(start, length) {
    const bytes = await file.slice(start, start + length).arrayBuffer()
    valid(bytes.byteLength === length)
    return new DataView(bytes)
  }
  const four = (view, offset) => String.fromCharCode(...new Uint8Array(view.buffer, offset, 4))
  async function boxes(start, end) {
    const list = []
    while (start < end) {
      valid(--budget >= 0)
      const left = end - start
      if (left === 4 && (await read(start, 4)).getUint32(0) === 0) break
      valid(left >= 8)
      const view = await read(start, Math.min(16, left))
      let size = view.getUint32(0),
        header = 8
      if (size === 1) {
        valid(left >= 16)
        size = view.getUint32(8) * 4294967296 + view.getUint32(12)
        header = 16
      } else if (size === 0) size = left
      valid(Number.isSafeInteger(size) && size >= header && size <= left)
      list.push({
        start,
        data: start + header,
        end: start + size,
        type: four(view, 4),
        index: view.getUint32(4),
      })
      start += size
    }
    return list
  }
  function redact(box) {
    scrubBytes += box.end - box.start
    valid(scrubBytes <= 4 * 1024 * 1024)
    ranges.push(box)
  }
  async function metadata(parent) {
    let start = parent.data
    if (start === parent.end) return
    valid(parent.end - start >= 4)
    // ISO meta has version/flags; QuickTime meta starts directly with child boxes.
    if ((await read(start, 4)).getUint32(0) === 0) start += 4
    const children = await boxes(start, parent.end)
    const locationKeys = new Set()
    for (const keys of children.filter((b) => b.type === 'keys')) {
      const size = keys.end - keys.data
      valid(size >= 8 && size <= 2 * 1024 * 1024)
      const view = await read(keys.data, size)
      const count = view.getUint32(4)
      let pos = 8
      for (let index = 1; index <= count; index++) {
        valid(pos + 8 <= size)
        const n = view.getUint32(pos)
        valid(n >= 8 && pos + n <= size)
        const key = new TextDecoder()
          .decode(new Uint8Array(view.buffer, pos + 8, n - 8))
          .replace(/\0+$/, '')
        if (
          /^(?:com\.apple\.quicktime\.)?location(?:[._-]|$)/i.test(key) ||
          /(?:^|\.)gps(?:coordinates|latitude|longitude|altitude|\.|$)/i.test(key)
        )
          locationKeys.add(index)
        pos += n
      }
    }
    for (const list of children.filter((b) => b.type === 'ilst')) {
      for (const item of await boxes(list.data, list.end)) {
        if (locationKeys.has(item.index) || isLocation(item)) redact(item)
      }
    }
  }
  const isLocation = (b) => ['©xyz', 'loci', 'gps ', 'GPS '].includes(b.type)
  async function scan(start, end, depth) {
    valid(depth < 8)
    for (const box of await boxes(start, end)) {
      if (box.type === 'moov') foundMovie = true
      if (isLocation(box)) redact(box)
      else if (box.type === 'meta') await metadata(box)
      else if (['moov', 'trak', 'udta', 'mdia'].includes(box.type))
        await scan(box.data, box.end, depth + 1)
      else if (box.type === 'cmov') valid(false)
    }
  }
  await scan(0, file.size, 0)
  valid(foundMovie)
  if (!ranges.length) return file
  // Equal-length padding keeps offsets and sample tables valid, even with moov before mdat.
  const parts = []
  let pos = 0
  for (const box of ranges.sort((a, b) => a.start - b.start)) {
    valid(box.start >= pos)
    const padding = new Uint8Array(box.end - box.start)
    new DataView(padding.buffer).setUint32(0, padding.length)
    padding.set([102, 114, 101, 101], 4)
    parts.push(file.slice(pos, box.start), padding)
    pos = box.end
  }
  parts.push(file.slice(pos))
  const result = new Blob(parts, { type: file.type })
  valid(result.size === file.size)
  return result
}

function picked() {
  $('locationOption').hidden = !selected.some(hasMovieTags)
  $('pickStatus').textContent = ''
  blobs.forEach((s) => URL.revokeObjectURL(s))
  blobs = []
  $('picked').replaceChildren(
    ...selected.map((a, i) => {
      const row = el('div', 'pick')
      if (isVideoFile(a)) {
        const badge = el('span', 'videoBadge', '▶')
        badge.setAttribute('aria-hidden', 'true')
        row.append(badge)
      } else if (a.type.startsWith('image/')) {
        const pic = el('img', 'thumb')
        if (a.source) pic.src = a.url
        else {
          try {
            pic.src = URL.createObjectURL(a)
            blobs.push(pic.src)
          } catch {}
        }
        row.append(pic)
      }
      row.append(el('span', '', a.name + ' · ' + size(a.size)))
      if (i)
        row.append(
          btn('↑', () => {
            ;[selected[i - 1], selected[i]] = [a, selected[i - 1]]
            picked()
          }),
        )
      row.append(
        btn('×', () => {
          selected.splice(i, 1)
          picked()
        }),
      )
      return row
    }),
  )
}
function attach(list) {
  if (busy || !list.length) return
  if (!$('editor').open) {
    editAlbum(false)
    $('editor').showModal()
  }
  if (selected.length + list.length > limits.maxFiles) $('problem').textContent = limitLabel()
  else {
    $('problem').textContent = ''
    selected.push(...list)
    picked()
  }
}
// Some mobile pickers update FileList before delivering change, or only emit input.
// Keep the original file input intact until the next tap. A selection is consumed once.
let waitingFor = null,
  pickerTimer,
  pickerHint
const handled = new WeakMap()
function finishPicking(message = '') {
  waitingFor = null
  clearInterval(pickerTimer)
  clearTimeout(pickerHint)
  $('pickStatus').textContent = message
}
function receiveFiles(input) {
  if (!input || busy || !input.files?.length || handled.get(input) === input.files) return
  const files = Array.from(input.files)
  handled.set(input, input.files)
  finishPicking()
  if (files.some((f) => isVideoFile(f) && !f.size)) {
    $('problem').textContent = t('The video is empty. Save it to Files and select it again.')
    return
  }
  attach(files)
  if (files.some(isVideoFile) && !$('problem').textContent) {
    if (!album) $('pickStatus').textContent = t('Video ready. Select Add to board to upload.')
    requestAnimationFrame(() => $('submit').scrollIntoView({ block: 'nearest' }))
  }
}
{
  const input = $('files')
  input.addEventListener('click', () => {
    finishPicking(t('Waiting for the selected file…'))
    input.value = ''
    handled.delete(input)
    waitingFor = input
    pickerTimer = setInterval(() => receiveFiles(input), 500)
    pickerHint = setTimeout(() => {
      clearInterval(pickerTimer)
      receiveFiles(input)
      if (waitingFor === input)
        $('pickStatus').textContent = t(
          'Preparing a video can take a while. Wait for the file name and size.',
        )
    }, 15000)
  })
  input.addEventListener('input', () => receiveFiles(input))
  input.addEventListener('change', () => receiveFiles(input))
  input.addEventListener('cancel', () => {
    receiveFiles(input)
    if (waitingFor === input) finishPicking()
  })
}
$('editor').addEventListener('close', () => finishPicking())
const enabled = () =>
  !$('libraryBox').open &&
  !$('product').open &&
  !$('board').hidden &&
  !$('viewer').open &&
  !$('pair').open &&
  !busy
document.ondragover = (e) => {
  e.preventDefault()
  if (enabled() && !$('editor').open && e.dataTransfer.types.includes('Files'))
    $('overlay').hidden = false
}
document.ondragleave = (e) => {
  if (!e.relatedTarget) $('overlay').hidden = true
}
document.ondrop = (e) => {
  e.preventDefault()
  $('overlay').hidden = true
  if (enabled()) attach(e.dataTransfer.files)
}
document.onpaste = (e) => {
  if (enabled() && e.clipboardData?.files.length) {
    e.preventDefault()
    attach(e.clipboardData.files)
  }
}
$('editor').oncancel = (e) => {
  if (busy) e.preventDefault()
}
$('post').onsubmit = async (e) => {
  e.preventDefault()
  if (busy) return
  if (album && (selected.length < 2 || selected.some((a) => !media(a) && !isVideoFile(a)))) {
    $('problem').textContent = t('Choose at least two supported photos or videos')
    return
  }
  if (!album && selected.some((a) => a.source)) {
    $('problem').textContent = t('Open “Create album” to save photos from the board')
    return
  }
  let m = {
    album,
    title: $('name').value.trim(),
    desc: $('desc').value.trim(),
    link: $('link').value.trim(),
    files: selected.map((a) => (a.source ? { source: a.source } : { name: a.name, size: a.size })),
  }
  const head = new Blob([JSON.stringify(m)])
  let body
  if (!m.title && !m.desc && !m.link && !selected.length) {
    $('problem').textContent = t('Add text, a link or files')
    return
  }
  if (
    selected.reduce((n, a) => n + a.size, 0) > limits.maxGiB * 1024 ** 3 ||
    selected.length > limits.maxFiles ||
    head.size > limits.metadataBytes
  ) {
    $('problem').textContent = limitLabel()
    return
  }
  finishPicking()
  const xhr = new XMLHttpRequest()
  busy = true
  $('problem').textContent = ''
  const disable = (v) =>
    $('editor')
      .querySelectorAll('input,button,textarea')
      .forEach((x) => (x.disabled = v))
  disable(true)
  try {
    const parts = [head]
    for (const file of selected.filter((item) => !item.source)) {
      if ($('hideLocation').checked && hasMovieTags(file)) {
        $('submit').textContent = t('Checking location tags…')
        parts.push(await withoutMovieLocation(file))
      } else parts.push(file)
    }
    body = new Blob(parts, { type: 'application/octet-stream' })
    $('submit').textContent = t('Uploading · ') + '0%'
  } catch {
    busy = false
    disable(false)
    $('submit').textContent = album ? t('Create album') : t('Add to board')
    $('problem').textContent = t(
      'Could not check location tags. Nothing was sent. Try selecting the video from Files.',
    )
    return
  }
  xhr.open('POST', '/add')
  xhr.setRequestHeader('X-Board', '1')
  xhr.setRequestHeader('X-Meta-Length', String(head.size))
  xhr.upload.onprogress = (e) => {
    $('submit').textContent = t('Uploading · ') + Math.floor((100 * e.loaded) / body.size) + '%'
  }
  xhr.onloadend = async () => {
    busy = false
    disable(false)
    $('submit').textContent = album ? t('Create album') : t('Add to board')
    if (xhr.status !== 200) {
      let msg = t('Upload failed. Check your connection.')
      try {
        msg = t(JSON.parse(xhr.responseText).error)
      } catch {}
      $('problem').textContent = msg
      if (xhr.status === 401) lock()
      return
    }
    $('post').reset()
    selected = []
    picked()
    $('editor').close()
    $('query').value = ''
    choose(album ? 'media' : 'all')
    editAlbum(false)
    await reload(true)
  }
  try {
    xhr.send(body)
  } catch {
    busy = false
    disable(false)
    $('submit').textContent = album ? t('Create album') : t('Add to board')
    $('problem').textContent = t(
      'The browser could not read this file. Select it from Files and try again.',
    )
  }
}
$('library').onclick = () => {
  const chosen = new Map()
  const available = []
  for (const c of all)
    for (const i of photos(c)) {
      const a = c.files[i],
        url = path(c, i)
      if (selected.some((f) => f.url === url)) continue
      const b = btn('', () => {
        if (chosen.has(url)) chosen.delete(url)
        else if (chosen.size + selected.length < limits.maxFiles)
          chosen.set(url, { ...a, url, source: { id: c.id, slot: a.slot ?? i } })
        b.setAttribute('aria-pressed', String(chosen.has(url)))
        $('take').disabled = !chosen.size
        $('take').textContent = t('Add selected · ') + chosen.size
      })
      b.setAttribute('aria-label', a.name)
      b.title = a.name
      b.append(asset(c, i))
      available.push(b)
    }
  $('libraryGrid').replaceChildren(
    ...(available.length ? available : [el('p', '', t('All files are already selected'))]),
  )
  $('take').textContent = t('Add selected')
  $('take').disabled = true
  $('take').onclick = () => {
    $('libraryBox').close()
    attach([...chosen.values()])
  }
  $('libraryBox').showModal()
}
$('libraryBox').onclose = () => {
  $('libraryGrid').replaceChildren()
  $('take').onclick = null
}
function askRemoval(part) {
  const c = product,
    a = part === 'all' ? null : c.files[part],
    slot = a ? (a.slot ?? part) : 'all'
  $('confirmTitle').textContent = a
    ? t('Remove attachment?')
    : isAlbum(c)
      ? t('Delete the entire album?')
      : t('Delete card?')
  $('confirmText').textContent =
    (language === 'ru' ? '«' : '“') +
    (a ? a.name : c.title) +
    t(
      '” will disappear from the board on all devices. The files will stay in the Trash folder on the host computer.',
    )
  $('deleteProblem').textContent = ''
  $('cancelRemoval').onclick = () => $('confirmBox').close()
  $('approveRemoval').onclick = async () => {
    $('approveRemoval').disabled = true
    try {
      await api('/remove/' + c.id + '/' + slot, true)
      $('confirmBox').close()
      if ($('product').open) $('product').close()
      await reload(true)
    } catch (e) {
      $('deleteProblem').textContent = e.message
    } finally {
      $('approveRemoval').disabled = false
    }
  }
  $('confirmBox').showModal()
}
$('removeCard').onclick = () => askRemoval('all')
$('removeItem').onclick = () => askRemoval(photos(product)[position])

init()
