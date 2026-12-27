import { stations } from './network';

const clean = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\u0c80-\u0cff]+/g, ' ').trim();
/** Names people use that are in neither the short nor the official name. */
const ALSO: Record<string, string> = {
  kgwa: 'kempegowda bus stand kbs', brcs: 'ksr bangalore city sbc krantiveera', whtm: 'kadugodi', kram: 'k r puram krpuram tin factory',
  sbjt: 'csb', magr: 'mg road m g road', ectn: 'infosys', bmsd: 'delta electronics', itpl: 'itpl itpb', rvr: 'r v road', jpn: 'j p nagar',
  krmt: 'city market k r market', spgd: 'mantri mall', byph: 'byappanahalli', sgrc: 'tavarekere swagath', iimb: 'iim bangalore', jdhp: 'jayadeva hospital',
};
const index = stations.map((s) => ({ name: clean(s.name), words: clean(`${s.name} ${s.official} ${ALSO[s.id] ?? ''}`).split(' '), all: clean(`${s.name} ${s.official} ${s.kn} ${ALSO[s.id] ?? ''}`) }));

/** Edits needed to turn a into the start of b. */
function prefixDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return Math.min(...row);
}

export function searchStations(query: string): number[] {
  const q = clean(query);
  if (!q) return [];
  const terms = q.split(' ');
  return index
    .map((s, i) => {
      if (s.name.startsWith(q)) return { i, score: 0 };
      // A match in the everyday name beats one in the official name or a nickname.
      const own = s.name.split(' ');
      const starts = (words: string[]) => terms.every((t) => words.some((w) => w.startsWith(t)));
      if (starts(own)) return { i, score: 1 };
      if (starts(s.words)) return { i, score: 2 };
      if (s.all.includes(q)) return { i, score: 3 };
      if (q.length < 4) return { i, score: 99 };
      const slack = q.length > 7 ? 2 : 1;
      const typos = (words: string[]) => Math.max(...terms.map((t) => Math.min(...words.map((w) => prefixDistance(t, w)))));
      if (typos(own) <= slack) return { i, score: 4 + typos(own) };
      return { i, score: typos(s.words) <= slack ? 7 + typos(s.words) : 99 };
    })
    .filter((r) => r.score < 99)
    .sort((a, b) => a.score - b.score || stations[a.i].name.localeCompare(stations[b.i].name))
    .map((r) => r.i);
}
