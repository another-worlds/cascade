// loads the built slice into a vm in TEST mode (no DOM, no WebGL): ctx.__slice exposes the game for checks
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.resolve(__dirname, '..') + '/';
function load(file = 'slice.js') {
  const ctx = { console, Math, Date, Proxy, Map, Set, Float32Array, Uint8Array, Uint16Array, Uint32Array, Int32Array, Int16Array, Int8Array, Uint8ClampedArray, Float64Array, ArrayBuffer, DataView, Promise, Symbol, WeakMap, JSON, Number, String, Object, Array, Error, TypeError, RegExp, parseInt, parseFloat, isNaN, isFinite, setTimeout, clearTimeout };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; ctx.__SLICE_TEST = true;
  if (process.env.SLICE_HASH) ctx.location = { hash: process.env.SLICE_HASH, search: '' };   // e.g. SLICE_HASH=#ship=old: the old 57 m K-12, until its code goes
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(dir + 'three.min.js', 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(dir + file, 'utf8'), ctx, { filename: file });
  return ctx;
}
module.exports = { load, dir };
