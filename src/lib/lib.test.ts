import { describe, expect, it } from 'vitest';
import lastTrains from '../../data/last_trains.json';
import { stationPoint } from './geometry';
import { placeOnMap } from './here';
import { firstTap, phoneOf } from './install';
import { departures, formatTime, lines, serviceFor, stationIndex, stations } from './network';
import { formatKm, nearest } from './near';
import { CHANGE_SECONDS, findRoute, firstAndLast } from './route';
import { searchStations } from './search';

const s = (id: string) => stationIndex.get(id)!;
const names = (r: ReturnType<typeof findRoute>) => r!.legs.map((g) => [g.line.id, g.stops.length - 1, stations[g.towards].name]);

describe('network', () => {
  it('has every line and station', () => {
    expect(stations).toHaveLength(88);
    expect(lines.map((l) => l.stops.length)).toEqual([37, 32, 16, 6]);
  });
  it('picks the right timetable', () => {
    expect(serviceFor(new Date('2026-12-28T12:00:00+05:30'))).toBe('monday');
    expect(serviceFor(new Date('2026-12-29T12:00:00+05:30'))).toBe('weekday');
    expect(serviceFor(new Date('2026-12-27T12:00:00+05:30'))).toBe('sunday');
    expect(serviceFor(new Date('2026-12-26T12:00:00+05:30'))).toBe('holiday');
    // 1 am on Monday still belongs to Sunday night.
    expect(serviceFor(new Date('2026-12-28T01:00:00+05:30'))).toBe('sunday');
  });
  it('formats times past midnight', () => {
    expect(formatTime(24 * 3600 + 19 * 60)).toBe('12:19 am');
    expect(formatTime(12 * 3600)).toBe('12:00 pm');
  });
});

describe('routes', () => {
  it('Electronic City to Indiranagar', () => {
    const r = findRoute(s('etct'), s('idn'))!;
    expect(names(r)).toEqual([['yellow', 11, 'RV Road'], ['green', 7, 'Madavara'], ['purple', 7, 'Whitefield']]);
    expect([r.stopCount, r.changes, r.fare, r.cardPeak, r.cardOffPeak]).toEqual([25, 2, 80, 76, 72]);
  });
  it('starts at an interchange without a pointless change', () => {
    expect(names(findRoute(s('kgwa'), s('magr')))).toEqual([['purple', 4, 'Whitefield']]);
    expect(findRoute(s('rvr'), s('jdhp'))!.changes).toBe(0);
  });
  it('returns nothing for the same station', () => expect(findRoute(3, 3)).toBeNull());
  it('every pair works, is symmetric, and fastest equals fewest changes', () => {
    for (let a = 0; a < 88; a++) for (let b = a + 1; b < 88; b++) {
      const r = findRoute(a, b)!, back = findRoute(b, a)!, few = findRoute(a, b, 'fewest')!;
      expect(r.legs[0].stops[0]).toBe(a);
      expect(r.legs[r.legs.length - 1].stops.slice(-1)[0]).toBe(b);
      expect(back.stopCount).toBe(r.stopCount);
      expect(few.changes).toBe(r.changes);
      expect(few.stopCount).toBe(r.stopCount);
    }
  });
});

describe('first and last trains', () => {
  it('exist for every pair on every timetable, and the last one makes its changes', () => {
    for (const service of ['weekday', 'monday', 'sunday', 'holiday'])
      for (let a = 0; a < 88; a++) for (let b = 0; b < 88; b += 3) {
        if (a === b) continue;
        const r = findRoute(a, b)!, t = firstAndLast(r, service)!;
        expect(t.last).toBeGreaterThan(t.first);
        let at = t.last;
        r.legs.forEach((g, k) => {
          const next = departures(service, g.line, g.from, g.to).find((d) => d >= at + (k ? CHANGE_SECONDS : 0));
          expect(next).toBeDefined();
          at = next! + g.seconds;
        });
      }
  });
  it('matches the source timetable', () => {
    const t = firstAndLast(findRoute(s('etct'), s('rvr'))!, 'weekday')!;
    expect([formatTime(t.first), formatTime(t.last)]).toEqual(['6:09 am', '10:51 pm']);
  });
});

describe('last trains', () => {
  it('match BMRCL from both ends of every line', () => {
    const { _note, ...days } = lastTrains;
    for (const [service, byLine] of Object.entries(days)) for (const [name, clocks] of Object.entries(byLine)) {
      const line = lines.find((l) => l.id === name.toLowerCase())!, end = line.stops.length - 1;
      clocks.forEach((clock, d) => {
        const last = departures(service, line, d ? end : 0, d ? 0 : end).pop()!, [h, m] = clock.split(':').map(Number);
        expect([service, name, d, last]).toEqual([service, name, d, (h * 60 + m) * 60]);
      });
    }
  });
});

describe('you are here', () => {
  it('sits on the station when you are at one', () => stations.forEach((st, i) => {
    const { point, near } = placeOnMap(st.at), [x, y] = stationPoint(i);
    expect(near.i).toBe(i);
    expect(Math.hypot(point![0] - x, point![1] - y)).toBeLessThan(0.01);
  }));
  it('is halfway along the line when you are halfway between two stations', () => {
    for (const l of lines) l.stops.slice(1).forEach((b, k) => {
      const a = l.stops[k], p = stationPoint(a), q = stationPoint(b), half = (n: 0 | 1) => (stations[a].at[n] + stations[b].at[n]) / 2;
      const { point } = placeOnMap([half(0), half(1)]);
      expect(Math.hypot(point![0] - (p[0] + q[0]) / 2, point![1] - (p[1] + q[1]) / 2)).toBeLessThan(1);
    });
  });
  it('is left off when you are far from the metro', () => expect(placeOnMap([23.02, 72.57]).point).toBeNull());
});

describe('nearest stations', () => {
  it('finds the closest ones, nearest first', () => {
    const near = nearest([12.9755, 77.6068]); // MG Road
    expect(stations[near[0].i].name).toBe('MG Road');
    expect(near[0].km).toBeLessThan(0.3);
    expect(near.map((n) => n.km)).toEqual(near.map((n) => n.km).sort((a, b) => a - b));
    expect(new Set(near.map((n) => n.i)).size).toBe(5);
  });
  it('every station is nearest to itself, and close to its neighbours', () => {
    stations.forEach((st, i) => expect(nearest(st.at, 1)[0]).toEqual({ i, km: 0 }));
    for (const l of lines) l.stops.slice(1).forEach((b, k) => expect(nearest(stations[b].at, 88).find((n) => n.i === l.stops[k])!.km).toBeLessThan(4));
  });
  it('writes distances', () => expect([0.01, 0.42, 0.98, 2.34, 12.6].map(formatKm)).toEqual(['50 m', '400 m', '1.0 km', '2.3 km', '13 km']));
});

describe('search', () => {
  const top = (q: string) => stations[searchStations(q)[0]]?.name;
  it.each([['majestic', 'Majestic'], ['mg road', 'MG Road'], ['kempegowda', 'Majestic'], ['indranagar', 'Indiranagar'], ['silk b', 'Silk Board'], ['kr puram', 'KR Pura'], ['jp nagar', 'JP Nagar'], ['whitefeild', 'Whitefield'], ['ಇಂದಿರಾನಗರ', 'Indiranagar'], ['btm', 'BTM Layout'], ['jayadeva hospital', 'Jayadeva'], ['sv road', 'SV Road'], ['electronc', 'Electronic City'], ['infosys', 'Konappana Agrahara']])('%s', (q, name) => expect(top(q)).toBe(name));
  it('finds nothing for nonsense', () => expect(searchStations('zzzzqq')).toEqual([]));
});

describe('home screen steps', () => {
  const iphone = (rest: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest} Mobile/15E148 Safari/604.1`;
  const android = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
  it.each([['iOS 27', 'Version/27.1', 'lines'], ['iOS 26', 'Version/26.2', 'dots'], ['iOS 18', 'Version/18.6', 'share'], ['Chrome on an iPhone', 'CriOS/143.0.0.0', 'chrome']])('%s', (_, v, first) => {
    expect(phoneOf(iphone(v))).toBe('iphone');
    expect(firstTap(iphone(v))).toBe(first);
  });
  it('Android, helping someone with an iPhone', () => { expect(phoneOf(android)).toBe('android'); expect(firstTap(android)).toBe('lines'); });
});
