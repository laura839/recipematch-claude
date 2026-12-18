/**
 * Unmoderated usability test (/usability-test): participants, task order and questions.
 * Based on the research plan (sections 44–48) and the structure of the first moderated test (T01).
 * Estonian only: the study is run in Estonian. No personal data is asked anywhere.
 */

/** T01 was the moderated test; these five take the test on their own. */
export const PARTICIPANT_CODES = ["T02", "T03", "T04", "T05", "T06"] as const;
export type ParticipantCode = (typeof PARTICIPANT_CODES)[number];

export type TaskId = "rm" | "web";
export type TaskOrder = "recipematch-first" | "web-first";

export function isParticipantCode(value: unknown): value is ParticipantCode {
  return typeof value === "string" && (PARTICIPANT_CODES as readonly string[]).includes(value);
}

/** Counterbalancing: T02, T04, T06 start with RecipeMatch; T03, T05 with ordinary web search. */
export function taskOrderFor(code: ParticipantCode): TaskOrder {
  return code === "T03" || code === "T05" ? "web-first" : "recipematch-first";
}

export function tasksInOrder(order: TaskOrder): [TaskId, TaskId] {
  return order === "web-first" ? ["web", "rm"] : ["rm", "web"];
}

export type Option = { value: string; label: string };

export type Question =
  | { id: string; kind: "choice"; label: string; options: Option[]; required: boolean }
  | { id: string; kind: "scale"; label: string; required: boolean }
  | { id: string; kind: "text"; label: string; hint?: string; required: boolean; short?: boolean };

const FREQUENCY: Option[] = [
  { value: "iga päev", label: "Iga päev" },
  { value: "mitu korda nädalas", label: "Mitu korda nädalas" },
  { value: "kord nädalas", label: "Kord nädalas" },
  { value: "harvem", label: "Harvem" },
];

const YES_NO: Option[] = [
  { value: "jah", label: "Jah" },
  { value: "ei", label: "Ei" },
];

export const SCALE_LABELS = { min: "1 – üldse ei nõustu", max: "5 – täiesti nõustun" };

export const BACKGROUND_QUESTIONS: Question[] = [
  { id: "bg_cooking", kind: "choice", label: "Kui sageli valmistad kodus toitu?", options: FREQUENCY, required: true },
  { id: "bg_search", kind: "choice", label: "Kui sageli otsid internetist retsepte?", options: FREQUENCY, required: true },
  {
    id: "bg_method",
    kind: "choice",
    label: "Millist meetodit kasutad tavaliselt retseptide leidmiseks?",
    options: [
      { value: "otsingumootor", label: "Otsingumootor (nt Google)" },
      { value: "retseptiveebileht", label: "Retseptiveebileht (nt Nami-Nami)" },
      { value: "sotsiaalmeedia", label: "Sotsiaalmeedia" },
      { value: "retseptirakendus", label: "Retseptirakendus" },
      { value: "muu", label: "Muu" },
    ],
    required: true,
  },
  {
    id: "bg_used_app",
    kind: "choice",
    label: "Kas oled varem kasutanud rakendust, mis soovitab retsepte olemasolevate koostisosade põhjal?",
    options: YES_NO,
    required: true,
  },
  {
    id: "bg_uses_existing",
    kind: "scale",
    label: "Retsepti valides arvestan sellega, millised koostisosad mul kodus juba olemas on.",
    required: true,
  },
  {
    id: "bg_difficulties",
    kind: "text",
    label: "Millised raskused tekivad sul sobiva retsepti leidmisel?",
    hint: "Võid vastata paari sõnaga.",
    required: false,
  },
];

export type TaskInfo = {
  id: TaskId;
  title: string;
  method: string;
  scenario: string;
  instructions: string[];
  openLabel: string;
};

export const TASKS: Record<TaskId, TaskInfo> = {
  web: {
    id: "web",
    title: "Tavapärane veebiotsing",
    method: "tavapärane veebiotsing",
    scenario:
      "Kujuta ette, et sul on kodus kanafilee, riis ja paprika. Leia internetist retsept, mille valmistamisel saad kasutada neid koostisosi. Retsept võib sisaldada ka tavapäraseid maitseaineid.",
    instructions: [
      "Otsi nii, nagu sa tavaliselt retsepte otsid: võid kasutada mis tahes otsingumootorit või retseptilehte.",
      "Kui oled leidnud retsepti, mille järgi saaksid süüa teha, ava see ja tutvu valmistamisjuhendiga.",
    ],
    openLabel: "Alusta ja ava Google uues vahelehes",
  },
  rm: {
    id: "rm",
    title: "RecipeMatch",
    method: "RecipeMatch",
    scenario:
      "Kujuta ette, et sul on kodus pasta, tomat ja juust. Ava RecipeMatch, sisesta nimetatud koostisosad ning leia sobiv retsept. Ava retsepti detailvaade ja tutvu valmistamisjuhendiga.",
    instructions: [
      "Kasuta ainult RecipeMatchi rakendust, mis avaneb uues vahelehes.",
      "Kui oled leidnud retsepti, mille järgi saaksid süüa teha, ava selle detailvaade ja tutvu valmistamisjuhendiga.",
    ],
    openLabel: "Alusta ja ava RecipeMatch uues vahelehes",
  },
};

/** Where each task's button takes the participant (opened in a new tab). */
export const TASK_URLS: Record<TaskId, string> = { web: "https://www.google.com/", rm: "/" };

/** Rating questions asked right after each task; ids are prefixed with the task id. */
export function taskRatingQuestions(task: TaskId): Question[] {
  return [
    { id: `${task}_success`, kind: "choice", label: "Kas leidsid sobiva retsepti?", options: YES_NO, required: true },
    {
      id: `${task}_recipe`,
      kind: "text",
      label: "Millise retsepti leidsid?",
      hint: "Retsepti nimi või link. Kui ei leidnud, jäta tühjaks.",
      required: false,
      short: true,
    },
    { id: `${task}_ease`, kind: "scale", label: "Ülesande täitmine oli lihtne.", required: true },
    { id: `${task}_comfort`, kind: "scale", label: "Seda otsinguviisi oli mugav kasutada.", required: true },
  ];
}

/** The eight open feedback questions of the research plan (section 48). */
export const OPEN_QUESTIONS: Question[] = [
  "Milline oli sinu esmamulje RecipeMatchi rakendusest?",
  "Mis tundus rakenduse kasutamisel kõige lihtsam?",
  "Millised tegevused tekitasid segadust või raskusi?",
  "Kuidas hindad koostisosade sisestamise protsessi?",
  "Kas retseptisoovituste leidmine oli sinu jaoks arusaadav?",
  "Kas retsepti detailvaates oli kogu vajalik teave olemas?",
  "Mida muudaksid rakenduses, et seda oleks lihtsam kasutada?",
  "Milliseid lisafunktsioone sooviksid tulevikus näha?",
].map((label, index) => ({ id: `open_${index + 1}`, kind: "text", label, required: true }));

export const COMPARISON_QUESTIONS: Question[] = [
  {
    id: "pref_method",
    kind: "choice",
    label: "Kumba otsinguviisi eelistaksid, kui tahaksid kodus olemasolevatest koostisosadest süüa teha?",
    options: [
      { value: "recipematch", label: "RecipeMatch" },
      { value: "veebiotsing", label: "Tavapärane veebiotsing" },
      { value: "vahet pole", label: "Vahet pole" },
    ],
    required: true,
  },
  { id: "pref_reason", kind: "text", label: "Miks? Palun põhjenda oma valikut.", required: true },
];

/** Timing fields stored for each task (seconds, ISO timestamps). */
export const TIMING_FIELDS = ["started_at", "ended_at", "duration_s"] as const;

/** Every answer key, in CSV column order. */
export function answerKeys(): string[] {
  const taskKeys = (task: TaskId) => [
    ...TIMING_FIELDS.map((f) => `${task}_${f}`),
    ...taskRatingQuestions(task).map((q) => q.id),
  ];
  return [
    "consent",
    ...BACKGROUND_QUESTIONS.map((q) => q.id),
    ...taskKeys("web"),
    ...taskKeys("rm"),
    ...OPEN_QUESTIONS.map((q) => q.id),
    ...COMPARISON_QUESTIONS.map((q) => q.id),
    "started_at",
    "completed_at",
  ];
}

export function allQuestions(): Question[] {
  return [
    ...BACKGROUND_QUESTIONS,
    ...taskRatingQuestions("web"),
    ...taskRatingQuestions("rm"),
    ...OPEN_QUESTIONS,
    ...COMPARISON_QUESTIONS,
  ];
}
