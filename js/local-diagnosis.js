export function localDiagnose(input) {
  const scores = { misfire: 0, overheat: 0, lean_mixture: 0, brakes: 0, suspension: 0 };
  const codes = input.obd.codes;

  if (codes.includes("P0300") || codes.includes("P0303")) scores.misfire += 3;
  if (codes.includes("P0128")) scores.overheat += 3;
  if (codes.includes("P0171")) scores.lean_mixture += 3;
  if (input.obd.rpmFluctuation) scores.misfire += 1;
  if (input.obd.tempHigh) scores.overheat += 2;
  if (input.obd.fuelTrim === "high_positive") scores.lean_mixture += 1;
  if (input.audio === "stumble") scores.misfire += 2;
  if (input.audio === "knock") scores.suspension += 2;
  if (input.audio === "squeal") scores.brakes += 2;
  if (input.accelerometer === "vibration_at_idle") scores.misfire += 1;
  if (input.accelerometer === "jerk_on_braking") scores.brakes += 2;
  if (input.accelerometer === "sway") scores.suspension += 2;

  return scores;
}

export const LABELS = {
  misfire: "Пропуски зажигания",
  overheat: "Перегрев двигателя",
  lean_mixture: "Бедная топливная смесь",
  brakes: "Проблема с тормозной системой",
  suspension: "Проблема с подвеской",
  ok: "Неисправностей не обнаружено"
};

export const RECOMMENDATIONS = {
  misfire: "Проверьте свечу и катушку зажигания в проблемном цилиндре. Если не поможет — обратитесь в сервис.",
  overheat: "Проверьте уровень антифриза и работу вентилятора. Не продолжайте движение — риск серьёзной поломки.",
  lean_mixture: "Проверьте шланги на подсос воздуха. Можно ехать осторожно, но лучше показать механику.",
  brakes: "Проверьте состояние тормозных колодок и дисков. Рекомендуется обратиться в сервис.",
  suspension: "Проверьте состояние амортизаторов и сайлентблоков. Рекомендуется обратиться в сервис.",
  ok: "Все параметры в норме. Продолжайте движение."
};

export const DANGER = ["overheat", "brakes"];
