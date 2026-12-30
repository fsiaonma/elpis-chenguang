// The only cloned values are plain inventory and price objects.
if (!globalThis.structuredClone) globalThis.structuredClone = (v) => JSON.parse(JSON.stringify(v))
if (!Array.prototype.at)
  Object.defineProperty(Array.prototype, 'at', {
    value: function (i: number) {
      return this[i < 0 ? this.length + i : i]
    },
  })
if (!String.prototype.replaceAll)
  Object.defineProperty(String.prototype, 'replaceAll', {
    value: function (from: string, to: string) {
      return this.split(from).join(to)
    },
  })
