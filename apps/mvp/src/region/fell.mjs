// What a death leaves (ADR 0117). The things themselves are drawn by the hands
// (they lie in the world like any other), the way to them is the wristband's
// (wrist/state.mjs, `fellTask`), the words at the waking are fight.mjs's. Here
// are only the starts of the debugger: the core lays it all (region/fell.rs).
export function createFell(R) {
  const beside = (r) => ({xz: r.xz, look: r.look});
  return {
    jumps: [
      {id: 'fell_air', label: 'Гибель на дороге: воздух кончается, вещи при вас', stage: 'air', at: beside},
      {id: 'fell_road', label: 'После гибели: ваши вещи лежат у дороги', stage: 'road', at: beside},
    ].map((j) => ({group: 'roads', scenario: 'fell', after: () => R.refresh(), ...j})),
  };
}
