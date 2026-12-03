const PROMPT_URL = "../prompts/diagnosis.md";
let promptTemplatePromise;

async function loadPromptTemplate() {
  if (!promptTemplatePromise) {
    promptTemplatePromise = fetch(PROMPT_URL).then((response) => {
      if (!response.ok) {
        throw new Error("Не удалось загрузить шаблон промпта: HTTP " + response.status);
      }
      return response.text();
    }).then((template) => template.replace(/<!--[\s\S]*?-->/g, "").trim());
  }
  return promptTemplatePromise;
}

export async function buildPrompt(input) {
  const codes = input.obd.codes.length
    ? input.obd.codes.join(", ")
    : "кодов ошибок нет";

  const extra = [];
  if (input.obd.rpmFluctuation) extra.push("обороты плавают");
  if (input.obd.fuelTrim && input.obd.fuelTrim !== "normal") {
    extra.push("коррекция топлива отклоняется от нормы");
  }
  if (input.obd.tempHigh) extra.push("температура выше нормы");

  const sensors = [];
  if (input.audio) sensors.push("аудио: " + input.audio);
  if (input.accelerometer) sensors.push("акселерометр: " + input.accelerometer);

  const values = {
    CODES: codes,
    OBD_EXTRA: extra.length
      ? extra.join("; ")
      : "Дополнительных параметров OBD нет",
    SENSORS: sensors.length
      ? sensors.join("; ")
      : "Данных с дополнительных датчиков нет"
  };

  const template = await loadPromptTemplate();
  return template.replace(/\{\{(CODES|OBD_EXTRA|SENSORS)\}\}/g, (match, key) => values[key]);
}
