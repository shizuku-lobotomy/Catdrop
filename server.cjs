'use strict'
const fs = require('node:fs'),
  f = fs.promises,
  os = require('node:os'),
  http = require('node:http')
const { join, extname } = require('node:path'),
  { randomBytes, randomInt, createHash } = require('node:crypto')
const id = () => randomBytes(16).toString('hex')
const { maxFiles, maxGiB } = require('./config.json')
if (
  !Number.isSafeInteger(maxFiles) ||
  maxFiles < 1 ||
  maxFiles > 10000 ||
  !Number.isSafeInteger(maxGiB) ||
  maxGiB < 1 ||
  maxGiB > 1048576
) {
  throw new Error('Invalid config.json. Use whole numbers: maxFiles 1–10000, maxGiB 1–1048576.')
}
const limits = { maxFiles, maxGiB, metadataBytes: 32768 + maxFiles * 1200 }
const priv = (a) =>
  require('node:net').isIPv4(a) && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a)
const num = (ip) => ip.split('.').reduce((n, i) => n * 256 + Number(i), 0)
const same = (ip, a, mask) => priv(ip) && priv(a) && ((num(ip) ^ num(a)) & num(mask)) === 0
function check(ok, status = 400, message = 'Check the card details') {
  if (!ok) throw Object.assign(Error(message), { status })
}
const types = new Map(
  Object.entries({
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.avif': 'image/avif',
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
  }),
)
const file = (name, size) => ({
  name,
  size,
  type: types.get(extname(name).toLowerCase()) || 'application/octet-stream',
})
async function regular(p) {
  const x = await f.lstat(p)
  check(x.isFile() && x.nlink === 1, 404)
  return x
}
async function folder(p) {
  await f.mkdir(p, { recursive: true })
  check((await f.lstat(p)).isDirectory(), 403)
}
async function upload(req, root, resolveMedia) {
  const size = Number(req.headers['content-length']),
    n = Number(req.headers['x-meta-length'])
  check(
    Number.isSafeInteger(size) &&
      Number.isInteger(n) &&
      n > 0 &&
      n <= limits.metadataBytes &&
      n <= size &&
      size - n <= maxGiB * 1024 ** 3,
    413,
    'Card exceeds upload limits',
  )
  const key = id(),
    tmp = join(root, '.tmp-' + key),
    head = Buffer.alloc(n)
  await f.mkdir(tmp)
  let used = 0,
    c,
    out,
    i = 0,
    pos = 0
  const copies = new Map()
  try {
    for await (const buf of req) {
      let off = 0
      if (used < n) {
        off = buf.copy(head, used, 0, Math.min(n - used, buf.length))
        used += off
        if (used < n) continue
        let m
        try {
          m = JSON.parse(head.toString())
        } catch {
          check(false)
        }
        check(m && Array.isArray(m.files))
        check(m.files.length <= maxFiles, 413, 'Card exceeds upload limits')
        const files = m.files.map((a, index) => {
          if (a?.source && m.album === true) {
            const source = resolveMedia(a.source)
            copies.set(index, source.path)
            return file(source.a.name, source.a.size)
          }
          check(
            a &&
              typeof a.name === 'string' &&
              a.name.length &&
              a.name.length <= 255 &&
              !/[\x00-\x1f\\/]/.test(a.name) &&
              Number.isSafeInteger(a.size) &&
              a.size >= 0 &&
              a.size <= size,
          )
          return file(a.name, a.size)
        })
        check(files.reduce((s, a, j) => s + (copies.has(j) ? 0 : a.size), n) === size)
        check(
          files.reduce((s, a) => s + a.size, 0) <= maxGiB * 1024 ** 3,
          413,
          'Card exceeds upload limits',
        )
        if (m.album === true)
          check(
            files.length >= 2 && files.every((a) => /^(image|video)\//.test(a.type)),
            400,
            'Choose at least two photos or videos',
          )
        let link = ''
        if (m.link) {
          let u
          try {
            u = new URL(m.link)
          } catch {
            check(false)
          }
          check(
            ['https:', 'http:'].includes(u.protocol) &&
              !u.username &&
              !u.password &&
              u.href.length <= 3000,
            400,
            'Enter an HTTP or HTTPS link',
          )
          link = u.href
        }
        const title = String(m.title || '')
            .trim()
            .slice(0, 120),
          desc = String(m.desc || '')
            .trim()
            .slice(0, 4000)
        check(title || desc || link || files.length, 400, 'Add text, a link or a file')
        c = {
          id: key,
          title:
            title ||
            files.find((a) => a.type.startsWith('application'))?.name ||
            (link ? new URL(link).hostname : files[0]?.name) ||
            'Note',
          desc,
          link,
          files,
          date: Date.now(),
        }
        if (m.album === true) {
          c.album = true
          c.title = title || 'Photo album'
        }
      }
      while (i < c.files.length && (off < buf.length || !c.files[i].size || copies.has(i))) {
        if (copies.has(i)) {
          const src = copies.get(i),
            dest = join(tmp, i + '.bin')
          check((await regular(src)).size === c.files[i].size, 409, 'The file has changed')
          await f.copyFile(src, dest, fs.constants.COPYFILE_EXCL)
          check((await regular(dest)).size === c.files[i].size, 409, 'The file has changed')
          i++
          continue
        }
        if (!out) out = await f.open(join(tmp, i + '.bin'), 'wx')
        const take = Math.min(buf.length - off, c.files[i].size - pos)
        if (take) {
          const { bytesWritten: b } = await out.write(buf, off, take)
          check(b > 0)
          off += b
          pos += b
        }
        if (pos === c.files[i].size) {
          await out.close()
          out = null
          i++
          pos = 0
        }
      }
    }
    check(c && i === c.files.length)
    await f.writeFile(join(tmp, 'card.json'), JSON.stringify(c))
    await f.rename(tmp, join(root, key))
    return c
  } catch (e) {
    if (out) await out.close().catch(() => {})
    await f.rm(tmp, { recursive: true, force: true })
    throw e
  }
}
async function download(req, res, p, a, save) {
  const { size } = await regular(p)
  let start = 0,
    end = size - 1
  if (req.headers.range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
    if (m && m[1]) {
      start = +m[1]
      if (m[2]) end = Math.min(end, +m[2])
    } else if (m && m[2]) start = Math.max(0, size - Number(m[2]))
    else start = size
    if (start > end) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + size })
      return res.end()
    }
    res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
    res.statusCode = 206
  }
  res.setHeader('Accept-Ranges', 'bytes')
  res.setHeader('Content-Length', end - start + 1)
  res.setHeader('Content-Type', save ? 'application/octet-stream' : a.type)
  res.setHeader(
    'Content-Disposition',
    (save ? 'attachment' : 'inline') +
      "; filename*=UTF-8''" +
      encodeURIComponent(a.name).replace(/'/g, '%27'),
  )
  if (!size || req.method === 'HEAD') return res.end()
  const stream = fs.createReadStream(p, { start, end })
  stream.on('error', () => res.destroy())
  res.on('close', () => stream.destroy())
  stream.pipe(res)
}
async function make(base, addr, mask, port = 8787) {
  const board = join(base, 'Board'),
    loose = join(base, 'Files'),
    trash = join(base, 'Trash')
  await folder(board)
  await folder(loose)
  const pin = String(randomInt(100000, 1000000)),
    host = addr + ':' + port,
    origin = 'http://' + host
  const attempts = new Map(),
    session = new Map(),
    cards = new Map()
  const trustFile = join(base, '.trusted-devices.json'),
    trusted = new Map()
  const lifetime = 90 * 86400
  const digest = (s) => createHash('sha256').update(s).digest('hex')
  try {
    await regular(trustFile)
    for (const [hash, until] of JSON.parse(await f.readFile(trustFile, 'utf8'))) {
      if (Number.isSafeInteger(until) && until > Date.now()) trusted.set(hash, until)
    }
  } catch (e) {
    if (e.code !== 'ENOENT') console.warn('Saved devices are unavailable. Sign in again.')
  }
  function persist() {
    for (const [hash, until] of trusted) if (until <= Date.now()) trusted.delete(hash)
    const tmp = trustFile + '.' + id()
    fs.writeFileSync(tmp, JSON.stringify([...trusted]), { flag: 'wx', mode: 0o600 })
    fs.renameSync(tmp, trustFile)
  }
  let direct = new Map(),
    sending = 0
  const labels = new Map()
  for (const d of await f.readdir(board, { withFileTypes: true })) {
    if (d.isFile() && /^f[a-f0-9]{64}\.json$/.test(d.name)) {
      try {
        const p = join(board, d.name)
        await regular(p)
        const { title, desc, revision } = JSON.parse(await f.readFile(p, 'utf8'))
        check(typeof title === 'string' && typeof desc === 'string' && typeof revision === 'string')
        labels.set(d.name.slice(0, -5), { title, desc, revision })
      } catch {
        console.warn('Skipped file label', d.name)
      }
      continue
    }
    if (!d.isDirectory() || !/^[a-f0-9]{32}$/.test(d.name)) continue
    try {
      const dir = join(board, d.name),
        p = join(dir, 'card.json')
      await regular(p)
      const c = JSON.parse(await f.readFile(p, 'utf8')),
        present = new Set(await f.readdir(dir))
      c.files = c.files
        .map((a, slot) => ({ ...a, slot }))
        .filter((a) => present.has(a.slot + '.bin'))
      if (c.id === d.name) cards.set(c.id, c)
    } catch {
      console.warn('Skipped card', d.name)
    }
  }
  async function list() {
    const local = [],
      fresh = new Map()
    for (const d of await f.readdir(loose, { withFileTypes: true })) {
      if (!d.isFile() || d.name.startsWith('.') || /^(desktop\.ini|thumbs\.db)$/i.test(d.name))
        continue
      const p = join(loose, d.name)
      let s
      try {
        s = await regular(p)
      } catch {
        continue
      }
      const key =
        'f' +
        createHash('sha256')
          .update(JSON.stringify([d.name, s.size, s.mtimeMs, s.ino]))
          .digest('hex')
      const c = {
        id: key,
        title: d.name,
        desc: '',
        link: '',
        date: s.mtimeMs,
        files: [file(d.name, s.size)],
        ...labels.get(key),
      }
      local.push(c)
      fresh.set(key, { p, c, ino: s.ino })
    }
    direct = fresh
    return [...cards.values(), ...local].sort((a, b) => b.date - a.date)
  }
  const web = new Map([
    ['/', ['index.html', 'text/html; charset=utf-8']],
    ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
    ['/lang.js', ['lang.js', 'text/javascript; charset=utf-8']],
    ['/style.css', ['style.css', 'text/css']],
    ['/cat.svg', ['cat.svg', 'image/svg+xml']],
    ['/empty.svg', ['empty.svg', 'image/svg+xml']],
    ['/art.png', ['art.png', 'image/png']],
  ])
  for (const name of ['favicon.ico', 'favicon.png', 'icon192.png', 'apple-touch-icon.png'])
    web.set('/' + name, [name, name.endsWith('.ico') ? 'image/x-icon' : 'image/png'])
  const slotOf = (c, slot) => c.files.find((a, j) => (a.slot ?? j) === slot)
  function resolveMedia({ id: k, slot }) {
    const entry = direct.get(k),
      c = entry?.c || cards.get(k),
      a = c && slotOf(c, slot)
    check(
      Number.isSafeInteger(slot) && a && /^(image|video)\//.test(a.type),
      404,
      'Refresh the photo list',
    )
    return { a, path: entry ? entry.p : join(board, k, slot + '.bin') }
  }
  const editing = new Set()
  async function checkFile(entry) {
    const s = await regular(entry.p)
    check(
      s.ino === entry.ino && s.mtimeMs === entry.c.date && s.size === entry.c.files[0].size,
      409,
      'The file has changed',
    )
  }
  async function edit(k, req) {
    const size = Number(req.headers['content-length'])
    check(Number.isSafeInteger(size) && size > 0 && size <= 32768)
    const chunks = []
    let received = 0
    for await (const chunk of req) {
      received += chunk.length
      check(received <= size)
      chunks.push(chunk)
    }
    check(received === size)
    let data
    try {
      data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    } catch {
      check(false)
    }
    check(typeof data?.title === 'string' && typeof data.desc === 'string')
    const entry = direct.get(k),
      c = entry?.c || cards.get(k)
    check(c, 404, 'This card has already been deleted')
    const title = data.title.trim(),
      desc = data.desc.trim()
    check(title && (title.length <= 120 || title === c.title) && desc.length <= 4000)
    check(
      data.revision === c.revision,
      409,
      'This card has changed. Refresh the board and reopen it.',
    )
    check(!editing.has(k), 409, 'This card is being updated')
    editing.add(k)
    try {
      const details = { title, desc, revision: id() }
      const dir = entry ? board : join(board, k)
      check((await f.lstat(dir)).isDirectory(), 403)
      const path = join(dir, entry ? k + '.json' : 'card.json')
      let record = details
      if (entry) {
        await checkFile(entry)
      } else {
        // The on-disk manifest retains the original slot of each attachment, even after removal.
        await regular(path)
        const original = JSON.parse(await f.readFile(path, 'utf8'))
        check(original.id === k && original.revision === c.revision, 409, 'Refresh this card')
        record = { ...original, ...details }
      }
      const temp = join(dir, '.' + id() + '.tmp')
      await f.writeFile(temp, JSON.stringify(record), { flag: 'wx', mode: 0o600 })
      try {
        await f.rename(temp, path)
      } catch (e) {
        await f.unlink(temp).catch(() => {})
        throw e
      }
      if (entry) {
        labels.set(k, details)
        const current = direct.get(k)
        if (current) Object.assign(current.c, details)
      } else Object.assign(c, details)
      return details
    } finally {
      editing.delete(k)
    }
  }
  async function remove(k, part) {
    const entry = direct.get(k),
      c = entry?.c || cards.get(k)
    check(c, 404, 'This card has already been deleted')
    check(!editing.has(k), 409, 'This card is being updated')
    editing.add(k)
    try {
      await folder(trash)
      const dir = entry ? loose : join(board, k)
      check((await f.lstat(dir)).isDirectory(), 403)
      if (part === 'all' && !entry) {
        await f.rename(dir, join(trash, k))
        cards.delete(k)
      } else if (entry) {
        check(part === 'all')
        await checkFile(entry)
        const dest = join(trash, 'file-' + id())
        await f.mkdir(dest)
        await f.rename(entry.p, join(dest, c.files[0].name))
        direct.delete(k)
        if (labels.delete(k)) {
          await f.rename(join(board, k + '.json'), dest + '.json').catch(() => {})
        }
      } else {
        const slot = Number(part),
          a = slotOf(c, slot)
        check(a && c.files.length > 1, 409, 'Refresh this card')
        const src = join(dir, slot + '.bin'),
          dest = join(trash, 'item-' + k + '-' + slot)
        await regular(src)
        await f.mkdir(dest, { recursive: true })
        check((await f.lstat(dest)).isDirectory(), 403)
        await f.rename(src, join(dest, slot + '.bin'))
        c.files = c.files
          .map((v, j) => ({ ...v, slot: v.slot ?? j }))
          .filter((v) => v.slot !== slot)
      }
    } finally {
      editing.delete(k)
    }
  }
  async function handle(req, res) {
    const ip = req.socket.remoteAddress,
      local = ip === addr
    function send(data, type = 'application/json; charset=utf-8', code = 200) {
      res.writeHead(code, { 'Content-Type': type })
      res.end(Buffer.isBuffer(data) || typeof data === 'string' ? data : JSON.stringify(data))
    }
    try {
      res.setHeader('Cache-Control', 'private, no-store')
      res.setHeader('Referrer-Policy', 'no-referrer')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; img-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
      )
      check((local || same(ip, addr, mask)) && req.headers.host === host, 403, 'Local network only')
      const get = ['GET', 'HEAD'].includes(req.method),
        url = req.url.split('?')[0]
      check(
        get ||
          (req.method === 'POST' &&
            req.headers.origin === origin &&
            req.headers['x-board'] === '1'),
        403,
        'Request rejected',
      )
      if (get && web.has(url)) {
        const [name, type] = web.get(url)
        if (url.includes('favicon') || url.includes('touch-icon') || url === '/icon192.png')
          res.setHeader('Cache-Control', 'private, max-age=86400')
        return send(await f.readFile(join(__dirname, 'web', name)), type)
      }
      if (url === '/login' && !get) {
        const t = Date.now(),
          a = (attempts.get(ip) || []).filter((n) => n > t - 60000)
        check(a.length < 6, 429, 'Wait one minute before trying again')
        if (req.headers['x-pin'] !== pin) {
          attempts.set(ip, [...a, t])
          check(false, 401, 'Incorrect code')
        }
        attempts.delete(ip)
        const token = id(),
          remember = !local && req.headers['x-remember'] === '1'
        if (remember) {
          trusted.set(digest(token), Date.now() + lifetime * 1000)
          persist()
        } else session.set(token, ip)
        res.setHeader(
          'Set-Cookie',
          'board=' +
            token +
            '; HttpOnly; SameSite=Strict; Path=/' +
            (remember ? '; Max-Age=' + lifetime : ''),
        )
        return send({ ok: true })
      }
      const key = (req.headers.cookie || '').match(/(?:^|; *)board=([a-f0-9]{32})(?:;|$)/)?.[1]
      const auth = session.get(key) === ip || !!(key && trusted.get(digest(key)) > Date.now())
      if (get && url === '/info')
        return send({ auth, local, origin, limits, pin: local ? pin : undefined })
      if (local && get && url === '/qr')
        return send(require('./qr.cjs')(origin + '/'), 'image/svg+xml')
      check(auth, 401, 'Enter the code shown on the host computer')
      if (get && url === '/cards') return send(await list())
      const update = /^\/edit\/([a-f0-9]+)$/.exec(url)
      if (!get && update) return send(await edit(update[1], req))
      const deletion = /^\/remove\/([a-f0-9]+)\/(all|\d+)$/.exec(url)
      if (!get && deletion) {
        await remove(deletion[1], deletion[2])
        return send({ ok: true })
      }
      if (!get && url === '/logout') {
        session.delete(key)
        if (trusted.delete(digest(key))) persist()
        res.setHeader('Set-Cookie', 'board=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0')
        return send({ ok: true })
      }
      if (local && !get && url === '/forget') {
        trusted.clear()
        persist()
        for (const [token, peer] of session) if (peer !== addr) session.delete(token)
        return send({ ok: true })
      }
      if (!get && url === '/add') {
        check(sending < 4, 429, 'Other uploads are in progress. Try again shortly.')
        sending++
        try {
          const c = await upload(req, board, resolveMedia)
          cards.set(c.id, c)
          return send({ id: c.id })
        } finally {
          sending--
        }
      }
      const m = /^\/(view|save)\/([a-f0-9]+)\/(\d+)$/.exec(url)
      if (get && m) {
        let [, action, k, i] = m,
          entry = direct.get(k),
          card = entry?.c || cards.get(k),
          a = card && slotOf(card, Number(i))
        check(a, 404, 'Attachment not found')
        const dir = entry ? loose : join(board, k)
        check((await f.lstat(dir)).isDirectory(), 403)
        return await download(
          req,
          res,
          entry ? entry.p : join(dir, i + '.bin'),
          a,
          action === 'save' || a.type.startsWith('application'),
        )
      }
      check(false, 404, 'Not found')
    } catch (e) {
      if (res.headersSent) return res.destroy()
      send(
        { error: e.status ? e.message : 'Check available disk space and folder permissions' },
        undefined,
        e.status || 500,
      )
    }
  }
  const server = http.createServer({ requestTimeout: 0 }, handle)
  server.setTimeout(120000)
  server.maxConnections = 80
  return { server, pin, origin, handle }
}
async function main() {
  const stopFile = join(__dirname, '.catdrop-stop')
  if (process.argv.includes('--stop')) {
    await f.writeFile(stopFile, 'stop', { flag: 'wx' }).catch((e) => {
      if (e.code !== 'EEXIST') throw e
    })
    return
  }
  const nets = Object.entries(os.networkInterfaces()).flatMap(([name, items]) =>
    items
      .filter((n) => !n.internal && priv(n.address) && n.cidr && Number(n.cidr.split('/')[1]) >= 8)
      .map((n) => ({ ...n, name })),
  )
  check(nets.length, 400, 'No local IPv4 address found. Check your connection to the router.')
  const wired = nets.filter((n) => n.name === 'Ethernet')
  let net = wired.length === 1 ? wired[0] : null
  if (!net) {
    check(!process.argv.includes('--ethernet'), 400, 'Could not identify a single Ethernet address')
    nets.forEach((v, i) => console.log(i + 1, v.name, v.address))
    const rl = require('node:readline/promises').createInterface({
      input: process.stdin,
      output: process.stdout,
    })
    try {
      net =
        nets[
          Number(
            await rl.question(
              'Select the number for your home Ethernet or Wi-Fi connection. Avoid VPN adapters. > ',
            ),
          ) - 1
        ]
    } finally {
      rl.close()
    }
  }
  check(net, 400, 'Invalid network selection')
  const { server, pin, origin } = await make(__dirname, net.address, net.netmask)
  server.on('error', (e) => {
    console.error(
      e.code === 'EADDRINUSE' ? 'Port 8787 is in use. Close the other instance first.' : e.message,
    )
    process.exitCode = 1
  })
  server.listen(8787, net.address, () => {
    const clearStop = () => {
      try {
        fs.unlinkSync(stopFile)
      } catch (e) {
        if (e.code !== 'ENOENT') console.warn(e.message)
      }
    }
    clearStop()
    const timer = setInterval(() => {
      if (!fs.existsSync(stopFile)) return
      clearInterval(timer)
      clearStop()
      server.close()
    }, 1000)
    timer.unref()
    console.log(
      '\n  Catdrop   •   Local board\n\n  Address  ' +
        origin +
        '\n  Code    ' +
        pin +
        '\n\n  Use only on a trusted network. HTTP traffic is unencrypted.\n  Press Ctrl+C or close this window to stop.\n',
    )
    if (process.platform === 'win32' && !process.argv.includes('--quiet'))
      require('node:child_process')
        .spawn('explorer.exe', [origin], { stdio: 'ignore' })
        .on('error', () => console.log('Open the address in your browser.'))
  })
}
if (require.main === module)
  main().catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
module.exports = { make, same }
