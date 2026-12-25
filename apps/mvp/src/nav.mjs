// Navigation on foot (Alex, 2026-12-22, item 5): the wristband's «Карта»
// page shows the place the body is in (MapView, scale 'place'); the player
// picks a point there (wheel or ↑ ↓, then E, Enter or the left button), and
// the guide signs of that place (the waysigns he liked) lead to it: each
// shows a cyan row with the arrow from that sign, the name and the distance.
// The visor's second line keeps the same arrow from the eyes when nothing
// else is on it. Picking the same point again, «Сбросить цель», or arriving
// clears it. Out of a place (in flight) the page shows the 'space' scale.
import * as THREE from 'three';
import {createMapView} from './map.mjs';
import {MODE} from './game/frames.mjs';
import {qrot} from './game/math.mjs';

const PLACE_NAME = {city: 'Город', station: 'Главная станция', belt_station: 'Поясная станция', settlement: 'Купол', outpost: 'Аванпост «Рудный-7»'};
const MAP_PAGE = 2;
/** Arrived: closer than this to a terminal, or this to a pad, m. */
const ARRIVE = {terminal: 3.5, pad: 9};

export function createNav({game, view, places, devices}) {
  const g = game.g;
  const map = createMapView({places});
  const st = {sel: 0, target: null, list: [], place: null};

  /** The place whose plan the map shows: the body's place, or the place the ship stands at with the body aboard. */
  function placeNow() {
    if (g.frame.kind !== 'ship') return g.frame.place ?? g.frame.id;
    const S = game.ship;
    if (S.mode === MODE.landed && S.landedPlace >= 0) return g.order[S.landedPlace] ?? null;
    return null;
  }
  const frameOf = (id) => g.frames[id];
  /** Eyes and gaze in a place's frame. */
  function bodyIn(placeId) {
    const f = frameOf(placeId);
    const eye = f.toLocal(game.eyeWorld());
    const cam = game.camera();
    const d3 = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.q);
    const dir = f.dirToLocal([d3.x, d3.y, d3.z]);
    return {pos: eye, dir, yaw: Math.atan2(dir[0], -dir[2])};
  }

  function buildList(placeId) {
    const items = map.items(placeId);
    const S = game.ship;
    if (S.mode === MODE.landed && S.landedPlace >= 0 && g.order[S.landedPlace] === placeId) {
      const f = frameOf(placeId);
      const p = f.toLocal(S.pos);
      const fwd = f.dirToLocal(qrot(S.q, [0, 0, -1]));
      items.unshift({id: 'ship', kind: 'ship', name: 'Ваше судно', pos: p, yaw: Math.atan2(fwd[0], -fwd[2])});
    }
    if (st.target && st.target.place === placeId) items.push({id: 'reset', kind: 'reset', name: 'Сбросить цель'});
    return items;
  }

  function onMapPage() { return devices.wrist.open && devices.wrist.page === MAP_PAGE; }

  function pick(it) {
    if (!it) return false;
    if (it.kind === 'reset' || st.target?.id === it.id) {
      st.target = null;
      game.toast('Цель снята', '');
    } else {
      st.target = {place: st.place, id: it.id, kind: it.kind, name: it.name, pos: it.pos.slice()};
      game.toast(`Цель: ${it.name}`, 'указатели ведут к ней');
    }
    refresh();
    return true;
  }

  /** Keys on the map page: wheel, ↑ ↓ move the choice; E, Enter, the left button pick. */
  function press(code) {
    if (!onMapPage() || !st.place) return false;
    if (code === 'ArrowUp' || code === 'ArrowDown') { move(code === 'ArrowUp' ? -1 : 1); return true; }
    if (code === 'KeyE' || code === 'Enter' || code === 'Mouse0') return pick(st.list[st.sel]);
    return false;
  }
  function wheel(d) {
    if (!onMapPage() || !st.place) return false;
    move(Math.sign(d));
    return true;
  }
  function move(d) {
    const n = st.list.length;
    if (!n) return;
    st.sel = ((st.sel + d) % n + n) % n;
    game.updateDevices(0, true);
  }
  function refresh() { game.updateDevices(0, true); }

  /** Each frame: the list, the signs, arrival. */
  function step() {
    const place = placeNow();
    if (place !== st.place) { st.place = place; st.sel = 0; }
    map.setScale(place ? 'place' : 'space');
    st.list = place ? buildList(place) : [];
    if (st.sel >= st.list.length) st.sel = Math.max(0, st.list.length - 1);
    // A target follows the ship if it is the ship.
    if (st.target?.id === 'ship') { const sh = st.list.find((i) => i.id === 'ship'); if (sh) st.target.pos = sh.pos; }
    // The signs of every place: the target's place points, the others stay as they are.
    for (const [id, b] of Object.entries(view.built)) {
      for (const w of b.anchors?.waysigns ?? []) w.set(st.target && st.target.place === id ? st.target : null);
    }
    // Arrived?
    if (st.target && place === st.target.place && !g.seated) {
      const me = bodyIn(place);
      const d = Math.hypot(me.pos[0] - st.target.pos[0], me.pos[2] - st.target.pos[2]);
      if (d < (st.target.kind === 'pad' || st.target.kind === 'ship' ? ARRIVE.pad : ARRIVE.terminal)) {
        game.toast(`На месте: ${st.target.name}`, '');
        st.target = null;
      }
    }
  }

  /** The visor's line toward the target, from the eyes: «◎ ↗ Переработка · 85 м». */
  function visorLine() {
    if (!st.target || g.seated || g.anim) return null;
    const place = placeNow();
    if (place !== st.target.place) return null;
    const me = bodyIn(place);
    const v = [st.target.pos[0] - me.pos[0], st.target.pos[2] - me.pos[2]];
    const fwd = [me.dir[0], me.dir[2]];
    const fl = Math.hypot(...fwd) || 1;
    const f = [fwd[0] / fl, fwd[1] / fl], r = [-f[1], f[0]];
    const a = Math.atan2(v[0] * r[0] + v[1] * r[1], v[0] * f[0] + v[1] * f[1]);
    const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
    return `◎ ${arrow} ${st.target.name} · ${Math.round(Math.hypot(...v))} м`;
  }

  /** The wristband's map page (devices.drawWristPage calls this). */
  function drawMap(ctx, W, H, t, spaceData) {
    const place = st.place;
    if (!place) { map.setScale('space'); map.draw(ctx, W, H, {space: spaceData}, t); return; }
    const me = bodyIn(place);
    const ship = st.list.find((i) => i.id === 'ship');
    const sel = st.list[st.sel];
    let footer = '';
    if (sel?.kind === 'reset') footer = 'E — снять цель';
    else if (sel) footer = `${sel.name} · ${Math.round(Math.hypot(sel.pos[0] - me.pos[0], sel.pos[2] - me.pos[2]))} м · ${st.target?.id === sel.id ? 'E — снять' : 'E — вести'}`;
    map.draw(ctx, W, H, {
      place, placeName: PLACE_NAME[place] ?? place, list: st.list, sel: st.sel, target: st.target?.place === place ? st.target : null,
      player: {pos: me.pos, yaw: me.yaw}, ship: ship ? {pos: ship.pos, yaw: ship.yaw} : null, footer,
    }, t);
  }

  return {
    map, st, step, press, wheel, pick, visorLine, drawMap, placeNow,
    get target() { return st.target; },
    /** Pick by id (tests and bots): the same as moving the choice there and pressing E. */
    pickId(id) { const i = st.list.findIndex((x) => x.id === id); if (i < 0) return false; st.sel = i; return pick(st.list[i]); },
    clear() { st.target = null; },
    /** The cyan rows the signs show now (for checks). */
    signs() { const out = []; for (const [id, b] of Object.entries(view.built)) for (const w of b.anchors?.waysigns ?? []) if (w.text) out.push({place: id, pos: w.pos, text: w.text}); return out; },
  };
}
export {MAP_PAGE};
