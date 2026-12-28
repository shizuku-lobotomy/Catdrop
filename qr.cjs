// QR version 2-L, byte mode, mask 0. Only encodes the LAN address.
module.exports = function qr(text) {
  const bytes = Buffer.from(text),
    bits = []
  if (bytes.length > 32) throw Error('Address too long')
  function put(v, n) {
    for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1)
  }
  put(4, 4)
  put(bytes.length, 8)
  for (let b of bytes) put(b, 8)
  put(0, 4)
  for (let i = 0; bits.length < 272; i++) put(i % 2 ? 17 : 236, 8)
  const mul = (x, y) => {
    let r = 0
    while (y) {
      if (y & 1) r ^= x
      x = (x << 1) ^ (x & 128 ? 285 : 0)
      y >>= 1
    }
    return r
  }
  let g = [1],
    p = 1
  for (let i = 0; i < 10; i++) {
    g.push(0)
    for (let j = g.length - 1; j > 0; j--) g[j] ^= mul(g[j - 1], p)
    p = mul(p, 2)
  }
  const rem = Array(10).fill(0)
  for (let i = 0; i < 272; i += 8) {
    let x = bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0) ^ rem.shift()
    rem.push(0)
    for (let j = 0; j < 10; j++) rem[j] ^= mul(g[j + 1], x)
  }
  rem.forEach((b) => put(b, 8))
  let m = Array.from({ length: 25 }, () => Array(25).fill(null))
  function set(x, y, v) {
    if (m[y] && x >= 0 && x < 25) m[y][x] = +v
  }
  for (let i = 0; i < 25; i++) {
    set(6, i, 1 - (i % 2))
    set(i, 6, 1 - (i % 2))
  }
  for (const [x, y] of [
    [3, 3],
    [21, 3],
    [3, 21],
    [18, 18],
  ]) {
    const small = x === 18,
      r = small ? 2 : 4
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        const k = Math.max(Math.abs(i), Math.abs(j))
        set(x + i, y + j, small ? k !== 1 : k !== 2 && k !== 4)
      }
  }
  const fmt = (i) => (0x77c4 >> i) & 1
  for (let i = 0; i < 8; i++) {
    set(8, i < 6 ? i : i + 1, fmt(i))
    set(24 - i, 8, fmt(i))
  }
  for (let i = 8; i < 15; i++) {
    set(i === 8 ? 7 : 14 - i, 8, fmt(i))
    set(8, 10 + i, fmt(i))
  }
  set(8, 17, 1)
  let pos = 0,
    up = true
  for (let x = 24; x > 0; x -= 2) {
    if (x === 6) x--
    for (let j = 0; j < 25; j++)
      for (let a of [x, x - 1]) {
        const y = up ? 24 - j : j
        if (m[y][a] === null) set(a, y, (bits[pos++] || 0) ^ ((a + y) % 2 === 0))
      }
    up = !up
  }
  if (pos !== 359) throw Error('Invalid QR layout')
  let d = ''
  m.forEach((row, y) =>
    row.forEach((v, x) => {
      if (v) d += 'M' + x + ' ' + y + 'h1v1h-1z'
    }),
  )
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="264" height="264" viewBox="-4 -4 33 33" shape-rendering="crispEdges"><rect x="-4" y="-4" width="33" height="33" fill="white"/><path d="' +
    d +
    '"/></svg>'
  )
}
