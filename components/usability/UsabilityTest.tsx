"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Answers } from "@/lib/usability/data";
import {
  BACKGROUND_QUESTIONS,
  COMPARISON_QUESTIONS,
  OPEN_QUESTIONS,
  PARTICIPANT_CODES,
  TASKS,
  TASK_URLS,
  isParticipantCode,
  taskOrderFor,
  taskRatingQuestions,
  tasksInOrder,
  type ParticipantCode,
  type Question,
  type TaskId,
} from "@/lib/usability/questions";
import { Field } from "./fields";

/**
 * Self-guided (unmoderated) usability test. Progress is kept in this browser's localStorage
 * and sent to /api/usability-test after every step. No names, emails or other personal data.
 */

type Step = "intro" | "background" | "task1" | "task2" | "open" | "compare" | "done" | "declined";
const FLOW: Step[] = ["intro", "background", "task1", "task2", "open", "compare", "done"];

type TimingPatch = Record<string, string | number | undefined>;

type State = { sessionId: string; code: ParticipantCode | null; step: Step; answers: Answers };

const STORAGE_KEY = "recipematch:usability-test:v1";
/** RecipeMatch's own saved ingredient list: cleared before the RecipeMatch task so everyone starts empty. */
const APP_INGREDIENTS_KEY = "recipematch:ingredients:v1";

function newState(code: ParticipantCode | null): State {
  return { sessionId: crypto.randomUUID(), code, step: "intro", answers: {} };
}

function loadState(presetCode: ParticipantCode | null): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as State;
      const sameCode = !presetCode || saved.code === presetCode;
      if (saved && typeof saved.sessionId === "string" && FLOW.concat("declined").includes(saved.step) && sameCode) {
        return { ...saved, code: isParticipantCode(saved.code) ? saved.code : presetCode };
      }
    }
  } catch {
    // Storage unavailable or corrupt: start a fresh session.
  }
  return newState(presetCode);
}

function missing(questions: Question[], answers: Answers): string[] {
  return questions.filter((q) => q.required && (answers[q.id] === undefined || answers[q.id] === "")).map((q) => q.id);
}

export function UsabilityTest({ presetCode }: { presetCode: ParticipantCode | null }) {
  const [state, setState] = useState<State | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "error">("idle");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Restoring from localStorage has to happen after mount (it does not exist on the server).
    setState(loadState(presetCode));
  }, [presetCode]);

  useEffect(() => {
    if (state) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const save = useCallback(async (s: State, completed: boolean) => {
    if (!s.code) return false;
    setSaveStatus("saving");
    try {
      const res = await fetch("/api/usability-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: s.sessionId, participantCode: s.code, completed, answers: s.answers }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setSaveStatus("idle");
      return true;
    } catch {
      setSaveStatus("error");
      return false;
    }
  }, []);

  if (!state) {
    return <Shell step="intro">{null}</Shell>;
  }

  const order = state.code ? tasksInOrder(taskOrderFor(state.code)) : (["rm", "web"] as [TaskId, TaskId]);

  const setAnswer = (id: string, value: string | number) =>
    setState((s) => (s ? { ...s, answers: { ...s.answers, [id]: value } } : s));
  const setAnswers = (patch: TimingPatch) =>
    setState((s) => {
      if (!s) return s;
      const answers: Answers = { ...s.answers };
      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined) delete answers[key];
        else answers[key] = value;
      }
      return { ...s, answers };
    });

  async function goTo(step: Step, extra: Answers = {}) {
    if (!state) return;
    const next: State = { ...state, step, answers: { ...state.answers, ...extra } };
    setShowErrors(false);
    if (step === "done") {
      const finished = { ...next, answers: { ...next.answers, completed_at: new Date().toISOString() } };
      const ok = await save(finished, true);
      if (!ok) return; // stay on the last step; the error message offers a retry
      setState(finished);
    } else {
      setState(next);
      void save(next, false);
    }
    scrollRef.current?.scrollTo({ top: 0 });
  }

  function next(questions: Question[], step: Step, extra: Answers = {}) {
    if (!state) return;
    if (missing(questions, { ...state.answers, ...extra }).length > 0) {
      setShowErrors(true);
      return;
    }
    void goTo(step, extra);
  }

  function restart() {
    setState(newState(presetCode));
    setSaveStatus("idle");
    setShowErrors(false);
  }

  const fieldList = (questions: Question[]) => (
    <div className="space-y-6">
      {questions.map((q) => (
        <Field
          key={q.id}
          question={q}
          value={state.answers[q.id]}
          onChange={(v) => setAnswer(q.id, v)}
          invalid={showErrors && missing([q], state.answers).length > 0}
        />
      ))}
    </div>
  );

  const errorBanner = showErrors && <p className="text-sm font-medium text-rose-600">Palun vasta kõigile kohustuslikele küsimustele.</p>;

  let content: React.ReactNode;
  switch (state.step) {
    case "intro":
      content = (
        <Intro
          presetCode={presetCode}
          code={state.code}
          consent={state.answers.consent === "jah"}
          showErrors={showErrors}
          onCode={(code) => setState({ ...state, code })}
          onConsent={(yes) => setState({ ...state, answers: { ...state.answers, consent: yes ? "jah" : "" } })}
          onStart={() => {
            if (!state.code || state.answers.consent !== "jah") return setShowErrors(true);
            void goTo("background", { started_at: state.answers.started_at ?? new Date().toISOString() });
          }}
          onDecline={() => setState({ ...state, step: "declined" })}
        />
      );
      break;
    case "background":
      content = (
        <Section title="Taustaküsimused" lead="Alustuseks mõned küsimused sinu toiduvalmistamise ja retseptide otsimise harjumuste kohta.">
          {fieldList(BACKGROUND_QUESTIONS)}
          {errorBanner}
          <Nav onBack={() => goTo("intro")} onNext={() => next(BACKGROUND_QUESTIONS, "task1")} />
        </Section>
      );
      break;
    case "task1":
    case "task2": {
      const index = state.step === "task1" ? 0 : 1;
      const task = order[index];
      const questions = taskRatingQuestions(task);
      content = (
        <TaskStep
          number={index + 1}
          task={task}
          answers={state.answers}
          onTiming={setAnswers}
          ratings={fieldList(questions)}
          errorBanner={errorBanner}
          onBack={() => goTo(index === 0 ? "background" : "task1")}
          onNext={() => next(questions, index === 0 ? "task2" : "open")}
        />
      );
      break;
    }
    case "open":
      content = (
        <Section
          title="Tagasiside RecipeMatchi kohta"
          lead="Kirjelda oma sõnadega, kuidas RecipeMatchi kasutamine sujus. Õigeid ega valesid vastuseid ei ole: iga mõte on kasulik."
        >
          {fieldList(OPEN_QUESTIONS)}
          {errorBanner}
          <Nav onBack={() => goTo("task2")} onNext={() => next(OPEN_QUESTIONS, "compare")} />
        </Section>
      );
      break;
    case "compare":
      content = (
        <Section
          title="Kahe otsinguviisi võrdlus"
          lead="Sa proovisid retsepti leida nii tavapärase veebiotsinguga kui ka RecipeMatchiga."
        >
          {fieldList(COMPARISON_QUESTIONS)}
          {errorBanner}
          {saveStatus === "error" && (
            <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
              Vastuste saatmine ebaõnnestus. Kontrolli internetiühendust ja proovi uuesti: sinu vastused on selles brauseris alles.
            </p>
          )}
          <Nav
            onBack={() => goTo("open")}
            onNext={() => next(COMPARISON_QUESTIONS, "done")}
            nextLabel={saveStatus === "saving" ? "Saadan…" : "Saada vastused"}
            busy={saveStatus === "saving"}
          />
        </Section>
      );
      break;
    case "done":
      content = (
        <Message title="Aitäh sulle!">
          <p>Sinu vastused on salvestatud. Sinu panus aitab RecipeMatchi paremaks muuta.</p>
          <p>Võid nüüd selle vahelehe ja RecipeMatchi vahelehe sulgeda.</p>
          <button type="button" onClick={restart} className="mt-6 text-sm text-stone-400 underline-offset-2 hover:underline">
            Alusta uut testi selles brauseris
          </button>
        </Message>
      );
      break;
    case "declined":
      content = (
        <Message title="Selge, aitäh!">
          <p>Sinult ei salvestatud ühtegi vastust. Võid selle vahelehe sulgeda.</p>
          <button type="button" onClick={restart} className="mt-6 text-sm font-medium text-emerald-700 underline-offset-2 hover:underline">
            Tagasi algusesse
          </button>
        </Message>
      );
      break;
  }

  return (
    <Shell step={state.step} scrollRef={scrollRef} saveError={saveStatus === "error" && state.step !== "compare"} onRetry={() => save(state, false)}>
      {content}
    </Shell>
  );
}

/* ---------- Layout ---------- */

function Shell({
  step,
  children,
  scrollRef,
  saveError,
  onRetry,
}: {
  step: Step;
  children: React.ReactNode;
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  saveError?: boolean;
  onRetry?: () => void;
}) {
  const position = FLOW.indexOf(step);
  const showProgress = position > 0 && step !== "done";
  return (
    // Covers the app's own navigation, so participants stay in the test until they open the task.
    <div ref={scrollRef} className="fixed inset-0 z-50 overflow-y-auto bg-stone-50">
      <div className="mx-auto w-full max-w-2xl px-4 pb-16 pt-6 md:pt-10">
        <header className="mb-6">
          <p className="text-sm font-semibold text-emerald-700">RecipeMatch · kasutajatestimine</p>
          {showProgress && (
            <div className="mt-3">
              <div className="flex justify-between text-xs text-stone-500">
                <span>
                  Samm {position} / {FLOW.length - 2}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-stone-200" role="progressbar" aria-valuemin={1} aria-valuemax={FLOW.length - 2} aria-valuenow={position}>
                <div className="h-1.5 rounded-full bg-emerald-500 transition-all" style={{ width: `${(position / (FLOW.length - 2)) * 100}%` }} />
              </div>
            </div>
          )}
        </header>
        {saveError && (
          <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            Vastuste vahesalvestus ebaõnnestus (sinu vastused on selles brauseris alles).{" "}
            <button type="button" onClick={onRetry} className="font-medium underline underline-offset-2">
              Proovi uuesti
            </button>
          </p>
        )}
        {children}
      </div>
    </div>
  );
}

function Section({ title, lead, children }: { title: string; lead?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-6 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-stone-200 md:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">{title}</h1>
        {lead && <p className="mt-2 text-stone-600">{lead}</p>}
      </div>
      {children}
    </section>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-stone-200">
      <h1 className="text-2xl font-bold text-stone-900">{title}</h1>
      <div className="mt-3 space-y-2 text-stone-600">{children}</div>
    </section>
  );
}

function Nav({
  onBack,
  onNext,
  nextLabel = "Edasi",
  busy,
}: {
  onBack?: () => void;
  onNext: () => void;
  nextLabel?: string;
  busy?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-stone-100 pt-6">
      {onBack ? (
        <button type="button" onClick={onBack} className="rounded-xl px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-100">
          ← Tagasi
        </button>
      ) : (
        <span />
      )}
      <button
        type="button"
        onClick={onNext}
        disabled={busy}
        className="rounded-xl bg-emerald-600 px-6 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
      >
        {nextLabel}
      </button>
    </div>
  );
}

/* ---------- Steps ---------- */

function Intro({
  presetCode,
  code,
  consent,
  showErrors,
  onCode,
  onConsent,
  onStart,
  onDecline,
}: {
  presetCode: ParticipantCode | null;
  code: ParticipantCode | null;
  consent: boolean;
  showErrors: boolean;
  onCode: (code: ParticipantCode) => void;
  onConsent: (yes: boolean) => void;
  onStart: () => void;
  onDecline: () => void;
}) {
  return (
    <Section title="Tere ja aitäh, et osaled!">
      <div className="space-y-3 text-stone-700">
        <p>
          See test on osa minu uurimistööst, milles hindan retseptirakenduse <strong>RecipeMatch</strong> kasutatavust ja võrdlen seda
          tavapärase veebiotsinguga. RecipeMatch leiab retsepte koostisosade põhjal, mis sul kodus olemas on.
        </p>
        <p>Testime rakendust, mitte sind: valesid vastuseid ega tegutsemisviise ei ole.</p>
      </div>

      <div className="rounded-2xl bg-stone-50 p-4 text-sm text-stone-700 ring-1 ring-stone-200">
        <p className="font-semibold text-stone-900">Mis sind ees ootab (umbes 15 minutit)</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Mõned taustaküsimused.</li>
          <li>Kaks lühikest retseptiotsingu ülesannet. Aega mõõdetakse automaatselt.</li>
          <li>Hinnangud ja tagasiside ning kahe otsinguviisi võrdlus.</li>
        </ol>
        <p className="mt-2">Kõige mugavam on testi teha arvutis.</p>
      </div>

      <div className="rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-900">
        <p className="font-semibold">Privaatsus</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Osalemine on vabatahtlik ja võid igal hetkel katkestada.</li>
          <li>Sinu nime, e-posti ega muid isikuandmeid ei küsita. Vastused seotakse ainult testisiku tunnusega.</li>
          <li>Vastused salvestatakse RecipeMatchi andmebaasi ja neid kasutatakse ainult selle uurimistöö jaoks.</li>
          <li>Vastuseid ei edastata kolmandatele osapooltele ega tehisintellekti teenustele.</li>
        </ul>
      </div>

      <div className={`rounded-2xl p-4 ring-1 ${showErrors && !code ? "ring-rose-300" : "ring-stone-200"}`}>
        {presetCode ? (
          <p className="text-stone-700">
            Sinu testisiku tunnus: <strong className="text-stone-900">{presetCode}</strong>
          </p>
        ) : (
          <label className="block">
            <span className="font-medium text-stone-900">Sinu testisiku tunnus</span>
            <span className="block text-sm text-stone-500">Selle said uurijalt koos testi lingiga.</span>
            <select
              value={code ?? ""}
              onChange={(e) => isParticipantCode(e.target.value) && onCode(e.target.value)}
              className="mt-2 h-12 w-full rounded-xl bg-white px-3 text-base ring-1 ring-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="" disabled>
                Vali tunnus
              </option>
              {PARTICIPANT_CODES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <label
        className={`flex cursor-pointer items-start gap-3 rounded-2xl p-4 ring-1 ${
          showErrors && !consent ? "ring-rose-300" : "ring-stone-200"
        }`}
      >
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => onConsent(e.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-emerald-600"
        />
        <span className="text-stone-800">Olen tutvunud uuringu kirjeldusega ja nõustun selles osalema.</span>
      </label>

      {showErrors && <p className="text-sm font-medium text-rose-600">Jätkamiseks vali testisiku tunnus ja kinnita nõusolek.</p>}

      <div className="flex flex-col-reverse items-stretch gap-3 border-t border-stone-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <button type="button" onClick={onDecline} className="rounded-xl px-4 py-2.5 text-sm font-medium text-stone-500 hover:bg-stone-100">
          Ma ei soovi osaleda
        </button>
        <button
          type="button"
          onClick={onStart}
          className="rounded-xl bg-emerald-600 px-6 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-emerald-700"
        >
          Alusta testi
        </button>
      </div>
    </Section>
  );
}

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function TaskStep({
  number,
  task,
  answers,
  onTiming,
  ratings,
  errorBanner,
  onBack,
  onNext,
}: {
  number: number;
  task: TaskId;
  answers: Answers;
  onTiming: (patch: TimingPatch) => void;
  ratings: React.ReactNode;
  errorBanner: React.ReactNode;
  onBack: () => void;
  onNext: () => void;
}) {
  const info = TASKS[task];
  const startedAt = answers[`${task}_started_at`] as string | undefined;
  const duration = answers[`${task}_duration_s`] as number | undefined;
  const running = Boolean(startedAt) && duration === undefined;
  const finished = duration !== undefined;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);

  const elapsed = startedAt ? Math.max(0, Math.round((now - Date.parse(startedAt)) / 1000)) : 0;
  const url = TASK_URLS[task];

  function start() {
    if (task === "rm") {
      try {
        localStorage.removeItem(APP_INGREDIENTS_KEY);
      } catch {
        // ignore: the app then simply starts with whatever it had
      }
    }
    setNow(Date.now());
    onTiming({ [`${task}_started_at`]: new Date().toISOString() });
    window.open(url, "_blank", "noopener");
  }

  function stop() {
    const end = Date.now();
    onTiming({
      [`${task}_ended_at`]: new Date(end).toISOString(),
      [`${task}_duration_s`]: Math.max(0, Math.round((end - Date.parse(startedAt!)) / 1000)),
    });
  }

  function reset() {
    if (!window.confirm("Kas alustada ülesannet otsast? Senine aeg kustutatakse.")) return;
    onTiming({ [`${task}_started_at`]: undefined, [`${task}_ended_at`]: undefined, [`${task}_duration_s`]: undefined });
  }

  return (
    <Section title={`Ülesanne ${number} / 2: ${info.title}`}>
      <div className="rounded-2xl bg-emerald-50 p-5 text-emerald-950">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Ülesanne</p>
        <p className="mt-1 text-lg leading-relaxed">{info.scenario}</p>
      </div>

      <ul className="list-disc space-y-1 pl-5 text-stone-700">
        {info.instructions.map((line) => (
          <li key={line}>{line}</li>
        ))}
        <li>
          Kui oled valmis (või ei leia sobivat retsepti ja soovid loobuda), tule <strong>sellele vahelehele tagasi</strong> ja vajuta
          „Lõpetasin“.
        </li>
      </ul>

      <div className="rounded-2xl p-5 text-center ring-1 ring-stone-200">
        {!startedAt && (
          <>
            <p className="text-sm text-stone-500">Aeg hakkab jooksma, kui vajutad nuppu.</p>
            <button
              type="button"
              onClick={start}
              className="mt-3 w-full rounded-xl bg-emerald-600 px-6 py-4 text-base font-semibold text-white shadow-sm transition hover:bg-emerald-700 sm:w-auto"
            >
              ▶ {info.openLabel}
            </button>
          </>
        )}
        {running && (
          <>
            <p className="text-sm font-medium text-emerald-700">Aeg jookseb</p>
            <p className="mt-1 font-mono text-5xl font-bold tabular-nums text-stone-900" aria-live="off">
              {formatDuration(elapsed)}
            </p>
            <button
              type="button"
              onClick={stop}
              className="mt-4 w-full rounded-xl bg-stone-900 px-6 py-4 text-base font-semibold text-white shadow-sm transition hover:bg-stone-700 sm:w-auto"
            >
              ■ Lõpetasin
            </button>
            <p className="mt-3 text-sm text-stone-500">
              Vaheleht ei avanenud?{" "}
              <a href={url} target="_blank" rel="noopener" className="font-medium text-emerald-700 underline underline-offset-2">
                Ava {info.title} siit
              </a>
            </p>
          </>
        )}
        {finished && (
          <>
            <p className="text-sm font-medium text-emerald-700">✓ Ülesanne tehtud</p>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-stone-900">{formatDuration(duration)}</p>
          </>
        )}
        {startedAt && (
          <button type="button" onClick={reset} className="mt-3 block w-full text-xs text-stone-400 underline-offset-2 hover:underline">
            Alustasin kogemata – alusta ülesannet otsast
          </button>
        )}
      </div>

      {finished && (
        <div className="space-y-6">
          <h2 className="text-lg font-semibold text-stone-900">Kuidas läks?</h2>
          {ratings}
        </div>
      )}
      {finished && errorBanner}
      <Nav onBack={onBack} onNext={finished ? onNext : () => undefined} nextLabel={finished ? "Edasi" : "Tee enne ülesanne ära"} busy={!finished} />
    </Section>
  );
}
