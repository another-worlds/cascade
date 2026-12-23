// The numbers the drawing stands on, each with the document it comes from.
// `src` is short here; the full list with links is in the review ПВ-051
// (docs/research/). No `src`: our own number, taken from no norm.
export const N = {
  module: {v: 6, unit: 'м', what: 'шаг колонн', src: 'ОНТП 14-93, табл. 15'},
  panel: {v: 1.2, unit: 'м', what: 'шаг стеновых панелей, кратен модулю 100 мм', src: 'ГОСТ 28984, 5.1'},
  lineW: {v: 0.05, unit: 'м', what: 'ширина линии на полу, не меньше', src: 'ASR A1.3, 5.3'},
  padLine: {v: 0.15, unit: 'м', what: 'линия для корабля; для техники 0,10 и другого цвета', src: 'EASA CS-ADR-DSN, L.590, L.595'},
  people: {v: 1.4, unit: 'м', what: 'проход для людей и ручной тележки', src: 'ОНТП 14-93, табл. 7'},
  aisle: {v: 1.5, unit: 'м', what: 'основной проход', src: 'Приказ 833н, п. 47'},
  red: {v: 3, unit: 'м', what: 'зазор вокруг корабля размахом до 15 м', src: 'ICAO Annex 14, 3.13.7'},
  zone: {v: 2.4, unit: 'м', what: 'полоса работ вокруг красной линии'},
  benchH: {v: 0.955, unit: 'м', what: 'верстак стоя, работа средней точности', src: 'ГОСТ 12.2.033, табл. 1'},
  benchL: {v: 3, unit: 'м', what: 'длина верстака'},
  standDepth: {v: 1.0, unit: 'м', what: 'место человека, не меньше 1,0 × 1,0 м', src: 'ASR A1.2, 5.1'},
  reachEasy: {v: 1.4, unit: 'м', what: 'верх зоны частой работы рук', src: 'ГОСТ 12.2.033, п. 3.3'},
  reachTop: {v: 2.1, unit: 'м', what: 'верх зоны редкой работы рук', src: 'ГОСТ 12.2.033, п. 3.3'},
  panelClear: {v: 2.0, unit: 'м', what: 'свободное место перед щитом', src: 'Приказ 833н, п. 47'},
  fire: {v: 0.62, unit: 'м', what: 'подход к огнетушителю'},
  jibR: {v: 3.0, unit: 'м', what: 'вылет крана рабочего места'},
  lift1: {v: 20.5, unit: 'кг', what: 'поднимает один человек, не больше', src: 'MIL-STD-1472H, 5.9.3.11.1'},
  luxWork: {v: 500, unit: 'лк', what: 'свет на рабочем месте', src: 'ГОСТ Р 55710, 4.5'},
  luxNear: {v: 300, unit: 'лк', what: 'свет вокруг рабочего места', src: 'ГОСТ Р 55710, 4.5'},
  luxFar: {v: 100, unit: 'лк', what: 'свет фона, не больше', src: 'ГОСТ Р 55710, 4.5'},
  exit: {v: 1.2, unit: 'м', what: 'ширина выхода', src: 'СП 1.13130, 4.3.3'},
  gate: {v: 1.5, unit: 'м', what: 'ворота шире машины на', src: 'СП 18, 5.37'},
};
