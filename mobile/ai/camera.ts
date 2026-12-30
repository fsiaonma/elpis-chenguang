import { classes } from './writer'
// Inspect the whole frame before the centre crop used by the recognisers.
// Charts have broad flat areas and hard edges. Check the centre separately so
// white margins alone do not disqualify a photographed product.
export function looksLikeGraphic(data: Uint8ClampedArray, size: number) {
  let flat = 0,
    middle = 0,
    samples = 0,
    textured = 0
  for (let y = 1; y < size; y++)
    for (let x = 1; x < size; x++) {
      const i = (y * size + x) * 4
      let delta = 0
      for (let j = i; j < i + 3; j++)
        delta += Math.abs(data[j] - data[j - 4]) + Math.abs(data[j] - data[j - 4 * size])
      if (delta <= 7) flat++
      if (delta >= 22) textured++
      if (x >= size / 4 && x < (3 * size) / 4 && y >= size / 4 && y < (3 * size) / 4) {
        samples++
        if (delta <= 7) middle++
      }
    }
  const total = (size - 1) ** 2
  return flat > total * 0.62 && middle > samples * 0.42 && textured < total * 0.29
}

export async function checkFrame(url: string) {
  const img = new Image()
  img.src = url
  await img.decode()
  const c = document.createElement('canvas')
  c.width = c.height = 160
  const ctx = c.getContext('2d')!
  ctx.drawImage(img, 0, 0, 160, 160)
  return looksLikeGraphic(ctx.getImageData(0, 0, 160, 160).data, 160)
}

let current: Worker | undefined
export async function identify(url: string, candidates?: (names: string[]) => void) {
  if (typeof __CHENGUANG_DEMO__ !== 'undefined' && __CHENGUANG_DEMO__) throw Error('Model disabled in demo')
  const img = new Image()
  img.src = url
  await img.decode()
  const c = document.createElement('canvas')
  c.width = c.height = 160
  const ctx = c.getContext('2d')!,
    side = Math.min(img.width, img.height)
  ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 160, 160)
  const pixels = new Uint8Array(ctx.getImageData(0, 0, 160, 160).data.buffer)
  let mean = 0,
    sq = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const v = (pixels[i] + 2 * pixels[i + 1] + pixels[i + 2]) / 4
    mean += v
    sq += v * v
  }
  if (side < 80 || sq / 25600 - (mean / 25600) ** 2 < 100) return ''
  return new Promise<string>((resolve, reject) => {
    const w = (current ??= new Worker('/inference/vision.js'))
    const timer = setTimeout(failed, 25000)
    function failed() {
      clearTimeout(timer)
      w.terminate()
      current = undefined
      reject(Error('识图模型暂时无法加载，可直接填品名或重新选图'))
    }
    let closer = false,
      first = -1
    w.onmessage = ({ data }) => {
      if (!data.rank) return failed()
      const [one, two] = data.rank
      if (one.s < 0.67 || one.s - two.s < 0.042) {
        if (!closer) {
          closer = true
          first = one.i
          const size = side * 0.7
          ctx.drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, 160, 160)
          const detail = new Uint8Array(ctx.getImageData(0, 0, 160, 160).data.buffer)
          w.postMessage({ pixels: detail }, [detail.buffer])
          return
        }
        if (first === one.i && one.s >= 0.55 && two.s >= 0.49) candidates?.([classes[one.i], classes[two.i]])
      }
      clearTimeout(timer)
      resolve((!closer || first === one.i) && one.s >= 0.67 && one.s - two.s >= 0.042 ? classes[one.i] : '')
    }
    w.onerror = failed
    w.postMessage({ pixels }, [pixels.buffer])
  })
}
