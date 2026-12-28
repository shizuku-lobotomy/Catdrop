const test = require('node:test'),
  assert = require('node:assert/strict'),
  { make, same } = require('./server.cjs')
const fs = require('node:fs/promises'),
  os = require('node:os'),
  path = require('node:path'),
  vm = require('node:vm')
const { Readable, Writable } = require('node:stream'),
  { once } = require('node:events')
const { randomBytes } = require('node:crypto')
test('Board, sessions, uploads and client gallery', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'catdrop-test-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  // Synthetic addresses for in-memory requests only.
  const ip = '172.24.71.22',
    peer = '172.24.71.24',
    mask = '255.255.255.0'
  assert(same(peer, ip, mask))
  assert(!same('172.24.72.1', ip, mask))
  let app = await make(root, ip, mask),
    cookie = ''
  async function req(url, extra = {}, body, from = peer) {
    const blocks = []
    if (body) for (let i = 0; i < body.length; i += 8317) blocks.push(body.subarray(i, i + 8317))
    const q = Readable.from(blocks)
    Object.assign(q, {
      url,
      socket: { remoteAddress: from },
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        host: ip + ':8787',
        origin: app.origin,
        'x-board': '1',
        cookie,
        'content-length': body?.length,
        ...extra,
      },
    })
    const chunks = [],
      headers = {}
    const r = new Writable({
      write(chunk, enc, cb) {
        chunks.push(chunk)
        cb()
      },
    })
    r.setHeader = (k, v) => (headers[k] = v)
    r.writeHead = (n, h) => {
      r.statusCode = n
      Object.assign(headers, h)
    }
    const done = once(r, 'finish')
    await app.handle(q, r)
    await done
    const buf = Buffer.concat(chunks)
    return { code: r.statusCode || 200, headers, buf, json: () => JSON.parse(buf) }
  }
  async function login() {
    let r = await req('/login', { 'x-pin': app.pin }, Buffer.alloc(0))
    assert.equal(r.code, 200)
    cookie = r.headers['Set-Cookie'].split(';')[0]
  }
  assert.equal((await req('/cards')).code, 401)
  assert.equal((await req('/info')).json().pin, undefined)
  assert.equal((await req('/info', {}, undefined, '203.0.113.8')).code, 403)
  assert.equal((await req('/login', { 'x-pin': '000000' }, Buffer.alloc(0))).code, 401)
  assert.equal((await req('/login', { origin: 'https://example.com' }, Buffer.alloc(0))).code, 403)
  assert.match((await req('/qr', {}, undefined, ip)).buf.toString(), /<svg/)
  await login()
  // Check declared attachment sizes without allocating a multi-gigabyte file.
  // At the limit an empty stream reaches the incomplete body check (400).
  const declared = (bytes) =>
    req('/add', { 'x-meta-length': '100', 'content-length': String(bytes + 100) }, Buffer.alloc(0))
  const { maxFiles, maxGiB } = require('./config.json')
  assert.equal((await req('/info')).json().limits.maxFiles, maxFiles)
  assert.equal((await declared(maxGiB * 1024 ** 3)).code, 400)
  assert.equal((await declared(maxGiB * 1024 ** 3 + 1)).code, 413)
  const art = (await req('/art.png')).buf
  const payload = [randomBytes(132890), art, art, randomBytes(524333), Buffer.alloc(0)]
  const files = ['игра.zip', 'кадр 1.png', 'кадр 2.png', 'тест.mp4', 'zero.txt'].map((name, i) => ({
    name,
    size: payload[i].length,
  }))
  const add = (m, data = []) => {
    const head = Buffer.from(JSON.stringify(m))
    return req('/add', { 'x-meta-length': String(head.length) }, Buffer.concat([head, ...data]))
  }
  assert.equal((await add({ link: 'javascript:void(0)', files: [] })).code, 400)
  const r = await add({ title: 'Игра', link: 'https://example.com', files }, payload)
  assert.equal(r.code, 200)
  const { id } = r.json(),
    list = async () => (await req('/cards')).json()
  const c = (await list())[0]
  assert.deepEqual(
    c.files.map((a) => a.name),
    files.map((a) => a.name),
  )
  for (let i = 0; i < files.length; i++) {
    const r = await req('/save/' + id + '/' + i)
    assert.match(r.headers['Content-Disposition'], /^attachment/)
    assert.deepEqual(r.buf, payload[i])
  }
  const range = await req('/view/' + id + '/3', { range: 'bytes=1000-2048' })
  assert.equal(range.code, 206)
  assert.deepEqual(range.buf, payload[3].subarray(1000, 2049))
  assert.equal((await req('/view/' + id + '/2', { range: 'bytes=9999999-' })).code, 416)
  await fs.writeFile(path.join(root, 'Files', 'тест.txt'), 'ok')
  assert.equal((await list()).length, 2)
  app = await make(root, ip, mask)
  assert.equal((await req('/cards')).code, 401)
  await login()
  assert.equal((await list()).length, 2)
  assert.equal((await req('/logout', {}, Buffer.alloc(0))).code, 200)
  assert.equal((await req('/cards')).code, 401)
  const loginAgain = async () => {
    const r = await req('/login', { 'x-pin': app.pin, 'x-remember': '1' }, Buffer.alloc(0))
    assert.match(r.headers['Set-Cookie'], /Max-Age=7776000/)
    cookie = r.headers['Set-Cookie'].split(';')[0]
  }
  await loginAgain()
  app = await make(root, ip, mask)
  assert.equal((await req('/cards', {}, undefined, '172.24.71.52')).code, 200)
  assert.equal((await req('/cards', {}, undefined, '172.24.72.52')).code, 403)
  assert.equal((await req('/forget', {}, Buffer.alloc(0))).code, 404)
  const album = (
    await add({ album: true, files: [{ source: { id, slot: 1 } }, { source: { id, slot: 2 } }] })
  ).json()
  assert(album.id)
  const remove = (id, n = 'all') => req('/remove/' + id + '/' + n, {}, Buffer.alloc(0))
  const edit = (key, values, headers = {}) =>
    req('/edit/' + key, headers, Buffer.from(JSON.stringify(values)))
  const details = { title: 'Updated', desc: 'First line\nВторая строка' }
  assert.equal((await edit(id, details, { cookie: '' })).code, 401)
  assert.equal((await edit(id, details, { origin: 'https://example.com' })).code, 403)
  assert.equal((await edit(id, { ...details, title: ' ' })).code, 400)
  assert.equal((await edit(id, { ...details, desc: 'x'.repeat(4001) })).code, 400)
  assert.equal((await edit(id, { ...details, link: '', files: [] })).code, 200)
  assert.equal((await edit(id, details)).code, 409)
  const updated = (await list()).find((a) => a.id === id)
  assert.equal(updated.desc, details.desc)
  assert.equal(updated.link, c.link)
  assert.equal(updated.date, c.date)
  assert.deepEqual(
    updated.files.map((a) => a.name),
    c.files.map((a) => a.name),
  )
  assert.deepEqual((await req('/save/' + id + '/0')).buf, payload[0])
  assert.equal((await edit(id, { ...details, desc: '', revision: updated.revision })).code, 200)
  assert.equal((await remove(album.id, 0)).code, 200)
  assert.equal((await edit(album.id, details)).code, 200)
  app = await make(root, ip, mask)
  const saved = (await list()).find((a) => a.id === album.id)
  assert.equal(saved.title, details.title)
  assert.equal(saved.desc, details.desc)
  assert.equal(saved.files[0].slot, 1)
  assert.equal((await list()).find((a) => a.id === id).desc, '')
  assert.equal((await req('/save/' + album.id + '/0')).code, 404)
  assert.deepEqual((await req('/save/' + album.id + '/1')).buf, art)
  assert.equal((await remove(album.id)).code, 200)
  assert.deepEqual((await req('/save/' + id + '/1')).buf, art)
  const loose = (await list()).find((a) => a.title === 'тест.txt')
  assert.equal((await edit(loose.id, { ...details, title: 'Edited / text' })).code, 200)
  app = await make(root, ip, mask)
  const renamed = (await list()).find((a) => a.id === loose.id)
  assert.equal(renamed.title, 'Edited / text')
  assert.equal(renamed.files[0].name, 'тест.txt')
  assert.equal((await req('/save/' + loose.id + '/0')).buf.toString(), 'ok')
  assert.equal((await remove(loose.id)).code, 200)
  const trash = path.join(root, 'Trash')
  const bin = (await fs.readdir(trash, { withFileTypes: true })).find(
    (d) => d.isDirectory() && d.name.startsWith('file-'),
  )
  assert.equal(await fs.readFile(path.join(trash, bin.name, 'тест.txt'), 'utf8'), 'ok')
  assert.equal((await list()).length, 1)
  assert.equal((await req('/logout', {}, Buffer.alloc(0))).code, 200)
  app = await make(root, ip, mask)
  assert.equal((await req('/cards')).code, 401)
  for (const name of ['favicon.ico', 'favicon.png', 'apple-touch-icon.png'])
    assert.equal((await req('/' + name)).code, 200)
  const html = (await req('/')).buf.toString(),
    js = (await req('/app.js')).buf.toString()
  const node = () => ({
    children: [],
    get firstChild() {
      return this.children[0]
    },
    append(...n) {
      this.children.push(...n)
    },
    replaceChildren(...n) {
      this.children = n
    },
    classList: { add() {}, toggle() {} },
    addEventListener(k, f) {
      this[k] = f
    },
    setAttribute() {},
    showModal() {
      this.open = true
    },
  })
  const ids = Object.fromEntries(Array.from(html.matchAll(/id="(\w+)"/g), (m) => [m[1], node()]))
  const document = {
    ...node(),
    getElementById: (k) => ids[k],
    querySelectorAll: () => [],
    createElement: node,
  }
  const ctx = vm.createContext({
    document,
    window: {},
    setInterval() {},
    clearTimeout,
    c,
    URL,
    Blob,
    TextDecoder,
  })
  vm.runInContext((await req('/lang.js')).buf.toString(), ctx)
  vm.runInContext(js.trim().replace(/\ninit\(\)$/, ''), ctx)
  await t.test(
    'Movie location filtering preserves media bytes and unrelated metadata',
    async () => {
      const { withoutMovieLocation } = ctx
      const num = (n) => {
        const out = Buffer.alloc(4)
        out.writeUInt32BE(n)
        return out
      }
      const box = (name, ...items) => {
        let buf = Buffer.concat(items.map((i) => (Buffer.isBuffer(i) ? i : Buffer.from(i))))
        return Buffer.concat([
          num(8 + buf.length),
          Buffer.isBuffer(name) ? name : Buffer.from(name, 'latin1'),
          buf,
        ])
      }
      const geo = 'synthetic-location'
      const tag = box(
        'meta',
        box(
          'keys',
          num(0),
          num(2),
          box('mdta', 'com.apple.quicktime.location.ISO6709'),
          box('mdta', 'com.apple.quicktime.title'),
        ),
        box(
          'ilst',
          box(num(1), box('data', num(1), num(0), geo)),
          box(num(2), box('data', num(1), num(0), 'Keep this title')),
        ),
      )

      const ft = box('ftyp', 'qt  ', num(0), 'qt  '),
        payload = box('mdat', Buffer.alloc(5000, 135))
      const xyz = box('©xyz', geo),
        loci = box('loci', geo)
      const tags = box(
        'moov',
        box('udta', xyz, loci, box('meta', num(0), tag.subarray(8))),
        box('trak', tag),
        tag,
      )
      const before = Buffer.concat([ft, tags, payload])
      const after = Buffer.from(
        await (await withoutMovieLocation(new Blob([before]))).arrayBuffer(),
      )
      assert.equal(before.length, after.length)
      assert.deepEqual(after.subarray(-payload.length), payload)
      assert(!after.includes(geo))
      assert.equal(after.toString().split('Keep this title').length - 1, 3)
      const raw = new Blob([ft, box('moov', box('udta', box('©nam', 'ABC'))), payload])
      assert.equal(await withoutMovieLocation(raw), raw)
      await assert.rejects(withoutMovieLocation(new Blob([ft, Buffer.from('bad moov')])))
    },
  )
  vm.runInContext('show(c,0)', ctx)
  assert.equal(ids.count.textContent, '1 / 3')
  ids.media.touchstart({ touches: [{ clientX: 240, clientY: 100 }] })
  ids.media.touchend({ touches: [], changedTouches: [{ clientX: 20, clientY: 105 }] })
  assert.equal(ids.count.textContent, '2 / 3')
  document.keydown({ target: {}, key: 'ArrowRight', preventDefault() {} })
  assert.equal(ids.count.textContent, '3 / 3')
  ids.next.onclick()
  assert.equal(ids.count.textContent, '1 / 3')
  assert.equal(ids.bottom.firstChild.firstChild.href, '/save/' + id + '/0')
})
