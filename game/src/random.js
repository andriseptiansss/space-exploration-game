// Starlight Cartographer — seeded randomness, so a fixed ?seed= replays the same star map.
export function createRandom(seed) {
  let s = seed >>> 0 || 1;
  function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  }
  function range(min, max) { return min + next() * (max - min); }
  function pick(list) { return list[Math.floor(next() * list.length)]; }
  return { next, range, pick, seed: s };
}
