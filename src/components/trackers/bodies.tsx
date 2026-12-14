"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { Area, Check, Chips, Fields, List, Multi, Num, Rows, Scale, Sect, Txt, useEditor } from "./editor";
import { avg, DAY_NAMES, f1, FLARE_SYMPTOMS, FPQ_ITEMS, FPQ_OPTIONS, FPQ_WORK_ITEMS, fpqScore, PHQ9_DIFFICULTY, PHQ9_ITEMS, PHQ9_OPTIONS, phq9Score, RATING, SYMPTOMS, TRIGGERS, weekDates, type TrackerId } from "@/lib/trackers/defs";
import { fmt, parseYmd } from "@/lib/dates";

type BodyProps = { periodKey: string; today: string; ratingCur?: number | null };

function Checkin() {
  return (
    <>
      <Sect title="Spoons available today" sub="How much energy do you have to spend? 0 is none, 12 is a full day."><Scale p="spoons" from={0} to={12} /></Sect>
      <Sect title="Symptoms" sub="0 = none, 10 = very severe">
        <div className="stackv">
          <div><b>Pain</b><Scale p="pain" from={0} to={10} /></div>
          <div><b>Fatigue</b><Scale p="fatigue" from={0} to={10} /></div>
          <div><b>Brain fog</b><Scale p="fog" from={0} to={10} /></div>
        </div>
      </Sect>
      <Sect title="Sleep and mood">
        <div className="row2">
          <label className="f">Hours slept <Num p="sleep" min={0} max={24} step={0.5} label="Hours slept" /></label>
          <div><b>Sleep quality</b><Chips p="quality" options={["Poor", "Fair", "Good"]} /></div>
        </div>
        <div><b>Mood</b><Chips p="mood" options={["Low", "Meh", "Okay", "Good", "Bright"]} /></div>
      </Sect>
      <Sect title="Note to self"><Area p="note" ph="Anything you want to remember about today?" /></Sect>
    </>
  );
}

function FlareSummary() {
  const { rec: r } = useEditor();
  const pain = (r.pain ?? []).filter((x: any) => x?.rating !== "" && x?.rating != null);
  const sy = FLARE_SYMPTOMS.filter(([k]) => r.sy?.[k] === "Yes").map((x) => x[1]);
  const d = r.dis ?? {};
  const im = [d.work && "Productivity under 50% at work or school", d.house && "Unable to do household work", d.social && "Unable to attend social, leisure or family activities"].filter(Boolean);
  return (
    <dl>
      <dt>When</dt><dd>{r.start || "Start time not set"}{r.dh || r.dm ? ` · ${r.dh || 0} h ${r.dm || 0} min` : ""}</dd>
      <dt>Pain</dt><dd>{pain.length ? pain.map((x: any, i: number) => <div key={i}>{x.time} — rating {x.rating}{x.loc ? `, ${x.loc}` : ""}{x.type ? ` (${x.type})` : ""}</div>) : "No readings yet"}</dd>
      <dt>Symptoms</dt><dd>{sy.length ? sy.join(", ") : "None marked"}</dd>
      <dt>Disability</dt><dd>{d.full ? <div>Completely disabled: {d.full} h</div> : null}{d.part ? <div>Partially disabled: {d.part} h</div> : null}{im.join(". ") || (!d.full && !d.part ? "—" : null)}</dd>
      <dt>Triggers</dt><dd>{(r.trig ?? []).join(", ") || "—"}</dd>
      <dt>Notes</dt><dd>{r.notes || "—"}</dd>
    </dl>
  );
}
function Flare() {
  return (
    <div className="two">
      <div className="stackv">
        <Sect title="Diary entry">
          <div className="row2">
            <label className="f">Start time <Txt p="start" type="time" label="Start time" /></label>
            <label className="f">Duration <span className="inline"><Num p="dh" min={0} max={72} label="Hours" /> h <Num p="dm" min={0} max={59} step={5} label="Minutes" /> min</span></label>
          </div>
          <div className="row2"><Check p="done" label="Diary entry complete" /><Check p="info" label="Information only (no flare)" /><Check p="woke" label="Woke with it" /><Check p="bed" label="Went to bed with it" /></div>
        </Sect>
        <Sect title="Symptoms">{FLARE_SYMPTOMS.map(([k, l]) => <div className="yn" key={k}><span>{l}</span><Chips p={`sy.${k}`} options={["Yes", "No"]} /></div>)}</Sect>
        <Sect title="Pain through the day"><Rows p="pain" cols={[["time", "Time"], ["rating", "Rating 0–10", "n"], ["loc", "Location"], ["type", "Type"]]} add="Add pain reading" /></Sect>
        <Sect title="Treatments"><Rows p="tx" cols={[["time", "Time"], ["what", "Treatment"], ["dose", "Dose"], ["relief", "Relief"]]} add="Add treatment" /></Sect>
        <Sect title="Disability">
          <div className="row2">
            <label className="f">Hours completely disabled <Num p="dis.full" min={0} max={24} step={0.25} label="Hours completely disabled" /></label>
            <label className="f">Hours partially disabled <Num p="dis.part" min={0} max={24} step={0.25} label="Hours partially disabled" /></label>
          </div>
          <Check p="dis.work" label="At work or school, but productivity under half of normal" />
          <Check p="dis.house" label="Unable to do household work" />
          <Check p="dis.social" label="Unable to attend social, leisure or family activities" />
        </Sect>
        <Sect title="Triggers"><Multi p="trig" options={TRIGGERS} /></Sect>
        <Sect title="Notes"><Area p="notes" ph="What was going on around this time?" /></Sect>
      </div>
      <aside className="card sum"><h3>Summary</h3><FlareSummary /></aside>
    </div>
  );
}

function FoodTotals() {
  const { rec: r } = useEditor();
  const t = (k: string) => (r.food ?? []).reduce((s: number, x: any) => s + (Number(x?.[k]) || 0), 0);
  return (
    <div className="lcs">
      {[["Total calories", t("cal")], ["Carbs", t("carbs")], ["Sugar", t("sugar")], ["Fat", t("fat")], ["Water", `${r.water || 0} cups`]].map(([l, v]) => (
        <span key={l as string}><small>{l}</small><b>{v}</b></span>
      ))}
    </div>
  );
}
function Water() {
  const { get, set } = useEditor();
  const w = get("water") || 0;
  return (
    <>
      <div className="water">
        {Array.from({ length: 16 }, (_, i) => (
          <button type="button" key={i} className={`wc${i < w ? " on" : ""}`} aria-label={`${i + 1} cups`} onClick={() => set("water", w === i + 1 ? i : i + 1)} />
        ))}
      </div>
      <small className="mute">1 cup = 8 fl oz = 0.24 litres. Tap the circles as you drink.</small>
    </>
  );
}
function Food() {
  return (
    <>
      <Sect title="Weight"><label className="f" style={{ maxWidth: 240 }}>Weight today <Num p="weight" min={0} label="Weight" /></label></Sect>
      <Sect title="Food">
        <Rows p="food" cols={[["time", "Time", "t"], ["qty", "Qty"], ["food", "Food"], ["cal", "Calories", "n"], ["carbs", "Carbs", "n"], ["sugar", "Sugar", "n"], ["fat", "Fat", "n"]]} add="Add food" />
        <FoodTotals />
      </Sect>
      <Sect title="Blood sugar and blood pressure"><Rows p="bp" cols={[["time", "Time", "t"], ["notes", "Notes"], ["level", "Sugar level", "n"], ["sbp", "SBP", "n"], ["dbp", "DBP", "n"]]} add="Add reading" /></Sect>
      <Sect title="Water"><Water /></Sect>
      <Sect title="Exercise and activity"><Rows p="ex" cols={[["act", "Activity"], ["time", "Time"], ["dist", "Distance"], ["wght", "Weight"], ["reps", "Reps"]]} add="Add activity" /></Sect>
    </>
  );
}

function Activity({ periodKey }: BodyProps) {
  return (
    <Sect title="This week" sub="Symptom severity 0–10. Rating uses the 0–100 CFS/FM rating scale.">
      <table className="grid stack">
        <thead><tr>{["Day", "Hours sleep", "Hours rest", "Activities and events", "Pain", "Fatigue", "Fog", "Other", "Comments", "Rating"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {weekDates(periodKey).map((d, i) => (
            <tr key={i}>
              <td className="dl" data-l="Day">{DAY_NAMES[i]} <span className="mute">{d.getDate()}</span></td>
              <td data-l="Hours sleep"><Num p={`d.${i}.sleep`} min={0} max={24} label="Hours sleep" /></td>
              <td data-l="Hours rest"><Num p={`d.${i}.rest`} min={0} max={24} label="Hours rest" /></td>
              <td data-l="Activities"><Txt p={`d.${i}.act`} label="Activities and events" /></td>
              <td data-l="Pain"><Num p={`d.${i}.pain`} min={0} max={10} sev label="Pain" /></td>
              <td data-l="Fatigue"><Num p={`d.${i}.fat`} min={0} max={10} sev label="Fatigue" /></td>
              <td data-l="Fog"><Num p={`d.${i}.fog`} min={0} max={10} sev label="Fog" /></td>
              <td data-l="Other"><Txt p={`d.${i}.other`} label="Other symptoms" /></td>
              <td data-l="Comments"><Txt p={`d.${i}.com`} label="Comments" /></td>
              <td data-l="Rating"><Num p={`d.${i}.rate`} min={0} max={100} step={5} label="Rating" /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Sect>
  );
}

function EnvelopeAverages() {
  const { rec: r } = useEditor();
  const all = (r.d ?? []).flat().filter(Boolean);
  const over = all.filter((x: any) => x.e !== "" && x.e != null && x.a !== "" && x.a != null && Number(x.a) > Number(x.e)).length;
  return (
    <div className="lcs">
      <span><small>Avg energy</small><b>{f1(avg(all.map((x: any) => x.e)))}</b></span>
      <span><small>Avg activity</small><b>{f1(avg(all.map((x: any) => x.a)))}</b></span>
      <span><small>Avg symptoms</small><b>{f1(avg(all.map((x: any) => x.s)))}</b></span>
      <span><small>Times activity exceeded energy</small><b>{over}</b></span>
    </div>
  );
}
function Envelope({ periodKey }: BodyProps) {
  return (
    <Sect title="Three times a day" sub="Scale: 1 = no energy, no activity or no symptoms. 10 = energy of a healthy person, high activity or worst symptoms imaginable.">
      <EnvelopeAverages />
      <table className="grid stack">
        <thead><tr><th>When</th><th>Energy</th><th>Activity</th><th>Symptoms</th><th>Comments</th></tr></thead>
        <tbody>
          {weekDates(periodKey).flatMap((d, i) =>
            ["AM", "PM", "EVE"].map((s, j) => (
              <tr key={`${i}${j}`} className={j === 0 ? "daystart" : undefined}>
                <td className="dl" data-l="When">{DAY_NAMES[i]} {d.getDate()} · {s}</td>
                <td data-l="Energy"><Num p={`d.${i}.${j}.e`} min={1} max={10} label="Energy level" /></td>
                <td data-l="Activity"><Num p={`d.${i}.${j}.a`} min={1} max={10} label="Activity level" /></td>
                <td data-l="Symptoms"><Num p={`d.${i}.${j}.s`} min={1} max={10} sev label="Symptom level" /></td>
                <td data-l="Comments"><Txt p={`d.${i}.${j}.c`} label="Comments" /></td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </Sect>
  );
}

function Symptoms({ periodKey }: BodyProps) {
  const ds = weekDates(periodKey);
  const rows: [string | null, number, number?][] = [...SYMPTOMS.map((s, i) => [s, i] as [string, number]), [null, 12, 0], [null, 13, 1], [null, 14, 2]];
  return (
    <Sect title="Symptoms this week" sub="Scale: none 0 · mild 1–3 · moderate 4–6 · severe 7–9 · very severe 10">
      <div className="scroll">
        <table className="grid" style={{ minWidth: 640 }}>
          <thead><tr><th>Symptom</th>{ds.map((d, i) => <th key={i} style={{ textAlign: "center" }}>{DAY_NAMES[i]}<br />{d.getDate()}</th>)}</tr></thead>
          <tbody>
            {rows.map(([s, i, k]) => (
              <tr key={i}>
                <td className="dl">{s ?? <Txt p={`custom.${k}`} ph="Your own symptom" />}</td>
                {ds.map((_, j) => <td key={j} style={{ textAlign: "center" }}><Num p={`v.${i}.${j}`} min={0} max={10} sev label={`${s ?? "Symptom"} ${DAY_NAMES[j]}`} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Sect>
  );
}

function Weekly({ periodKey }: BodyProps) {
  const ds = weekDates(periodKey);
  return (
    <Sect title="Plan your week" sub="Tip: write rest periods in as appointments, not leftovers.">
      <div className="scroll">
        <table className="grid" style={{ minWidth: 900 }}>
          <thead><tr><th />{ds.map((d, i) => <th key={i}>{DAY_NAMES[i]} {d.getDate()}</th>)}</tr></thead>
          <tbody>
            {["Morning", "Afternoon", "Evening"].map((p, k) => (
              <tr key={p}><td className="dl">{p}</td>{ds.map((_, i) => <td key={i}><Area p={`s.${k}_${i}`} rows={4} /></td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </Sect>
  );
}

function Mood({ periodKey }: BodyProps) {
  const { get, update, set } = useEditor();
  const k = parseYmd(periodKey);
  const n = new Date(k.getFullYear(), k.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: n }, (_, i) => i + 1);
  const levels: [number, string][] = [[3, "h"], [2, "h"], [1, "h"], [0, ""], [-1, "l"], [-2, "l"], [-3, "l"]];
  const toggle = (d: number, l: number) =>
    update((r) => {
      r.m = r.m ?? {};
      const a: number[] = r.m[d] ?? [];
      const i = a.indexOf(l);
      if (i < 0) { a.push(l); if (a.length > 2) a.shift(); } else a.splice(i, 1);
      r.m[d] = a;
    });
  return (
    <>
      <section className="card">
        <h3>How to use the mood chart</h3>
        <div className="row2" style={{ fontSize: 15 }}>
          <ul className="ul"><li>At the end of each day, mark your mood at its highest or lowest. On a day with both a high and a low, mark two.</li><li>Record hours slept each day, and your weight on the 14th and 28th.</li></ul>
          <ul className="ul"><li>Rate anxiety and irritability from 0 to 3 (3 is high).</li><li>List your medications and tick each day you took them. Choose A for alcohol or D for any drug not prescribed by a doctor.</li></ul>
        </div>
      </section>
      <section className="card">
        <div className="scroll">
          <table className="mood">
            <thead><tr><th className="lab">Day</th>{days.map((d) => <th key={d}>{d}</th>)}</tr></thead>
            <tbody>
              {levels.map(([l, c]) => (
                <tr key={l} className={c}>
                  <td className="lab">{l > 0 ? `High +${l}` : l < 0 ? `Low ${l}` : "Normal"}</td>
                  {days.map((d) => {
                    const on = (get(`m.${d}`) ?? []).includes(l);
                    return <td key={d}><button type="button" className={`mc${on ? " on" : ""}`} aria-pressed={on} aria-label={`Day ${d} mood ${l}`} onClick={() => toggle(d, l)} /></td>;
                  })}
                </tr>
              ))}
              <tr><td className="lab">Hours slept</td>{days.map((d) => <td key={d}><Num p={`d.${d}.sl`} min={0} max={24} label={`Day ${d} hours slept`} /></td>)}</tr>
              <tr><td className="lab">Weight (14th & 28th)</td>{days.map((d) => (d === 14 || d === 28 ? <td key={d}><Num p={`d.${d}.wt`} min={0} label={`Day ${d} weight`} /></td> : <td key={d} className="wd" />))}</tr>
              <tr><td className="lab">Anxiety 0–3</td>{days.map((d) => <td key={d}><Num p={`d.${d}.ax`} min={0} max={3} label={`Day ${d} anxiety`} /></td>)}</tr>
              <tr><td className="lab">Irritability 0–3</td>{days.map((d) => <td key={d}><Num p={`d.${d}.ir`} min={0} max={3} label={`Day ${d} irritability`} /></td>)}</tr>
              {[0, 1, 2, 3].map((m) => (
                <tr key={`m${m}`}>
                  <td className="lab"><Txt p={`meds.${m}.name`} ph="Medication (name / mg)" /></td>
                  {days.map((d) => (
                    <td key={d}><input type="checkbox" className="cb" aria-label={`Took medication ${m + 1} on day ${d}`} checked={!!get(`meds.${m}.d.${d}`)} onChange={(e) => set(`meds.${m}.d.${d}`, e.target.checked)} /></td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="lab">Alcohol / drugs</td>
                {days.map((d) => (
                  <td key={d}>
                    <select className="in tiny" aria-label={`Day ${d} alcohol or drugs`} value={get(`d.${d}.ad`) ?? ""} onChange={(e) => set(`d.${d}.ad`, e.target.value)}>
                      {["", "A", "D", "A+D"].map((o) => <option key={o}>{o}</option>)}
                    </select>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function EnvProfile({ ratingCur }: BodyProps) {
  return (
    <>
      <Sect title="Illness">
        <div className="frow"><span>CFS/FM rating</span><span><b>{ratingCur ?? "Not set"}</b> <Link href="/track/rating" className="mute">update on the rating scale</Link></span></div>
        <Fields rows={[["ill.other", "Other chronic"], ["ill.acute", "Acute"]]} />
      </Sect>
      <Sect title="Activity" sub="How much of each can you do before symptoms increase?">
        <Fields rows={[["act.hours", "Hours per day"], ["act.good", "Good / bad times"], ["act.house", "Housework"], ["act.shop", "Shopping"], ["act.stand", "Standing"], ["act.drive", "Driving"], ["act.ex", "Exercise"], ["act.mday", "Mental per day"], ["act.msess", "Mental per session"], ["act.social", "Social: in person"], ["act.phone", "Social: phone"]]} />
      </Sect>
      <Sect title="Sleep and rest"><Fields rows={[["sl.night", "Nighttime sleep"], ["sl.rest", "Daytime rests"]]} /></Sect>
      <Sect title="Feelings and moods"><Fields rows={[["fm.em", "Emotions", "a"], ["fm.sens", "Sensitivity", "a"]]} /></Sect>
      <Sect title="Stressors"><Fields rows={[["st.fin", "Finances", "a"], ["st.ppl", "People", "a"], ["st.sens", "Sensitivities: food / noise / weather", "a"]]} /></Sect>
      <Sect title="Summary"><Area p="summary" ph="Pulling it together: what does your envelope look like right now?" /></Sect>
      <Sect title="Vulnerabilities"><Area p="vuln" ph="What tends to push you outside your envelope?" /></Sect>
      <Sect title="Goals"><Area p="goals" ph="What would you like to change?" /></Sect>
    </>
  );
}

function Rating({ today }: BodyProps) {
  const { get, update } = useEditor();
  const cur = get("cur");
  const hist = Object.entries((get("hist") ?? {}) as Record<string, number>).sort();
  return (
    <div className="two">
      <section className="card">
        <h3>Where are you most days right now?</h3>
        <p className="mute" style={{ marginTop: 0 }}>Tap the description that fits. Your choice is saved for today.</p>
        {RATING.map(([v, t]) => (
          <button type="button" key={v} className={`lvl${cur === v ? " on" : ""}`} aria-pressed={cur === v}
            onClick={() => update((r) => { r.cur = v; r.hist = { ...(r.hist ?? {}), [today]: v }; })}>
            <b>{v}</b>{" "}<span>{t}</span>
          </button>
        ))}
      </section>
      <aside className="card sum">
        <h3>Your history</h3>
        {hist.length ? (
          <div className="bars">{hist.slice(-8).map(([d, v]) => <div className="bar" key={d}><span>{fmt(parseYmd(d))}</span><i style={{ width: `${Math.max(v, 2)}%` }} /><b>{v}</b></div>)}</div>
        ) : <p className="mute">No ratings yet.</p>}
      </aside>
    </div>
  );
}

function Targets() {
  return (
    <>
      <Sect title="My target" sub="Aim for a confidence of 7 or more. If it is lower, make the target smaller.">
        <Fields rows={[["what", "What", "t", "e.g. Walk"], ["much", "How much", "t", "e.g. 10 minutes"], ["when", "When", "t", "e.g. After lunch"], ["often", "How often", "t", "e.g. 4 days a week"]]} />
        <div><b>Confidence level</b> <span className="mute">0 = no confidence, 10 = totally confident</span><Scale p="conf" from={0} to={10} /></div>
      </Sect>
      <Sect title="Results"><Rows p="res" cols={[["date", "Date", "d"], ["c", "Comments"]]} add="Add result" /></Sect>
      <Sect title="Lessons"><Area p="lessons" ph="What I learned" rows={4} /></Sect>
    </>
  );
}
const Routines = () => (
  <>{[["m", "Morning routines"], ["a", "Afternoon routines"], ["e", "Evening routines"], ["b", "Bedtime routines"]].map(([k, l]) => <Sect key={k} title={l}><List p={k} ph="Add a routine" /></Sect>)}</>
);
const Relapse = () => (
  <>
    {[["tr", "Relapse triggers", "e.g. Too many errands in one day"], ["ws", "Relapse warning signs", "e.g. Skipping lunch, shorter temper"], ["rs", "Responses to warning signs", "e.g. Cancel one thing, add a rest"], ["av", "How to avoid relapses", "e.g. Keep two rest breaks non-negotiable"]].map(([k, l, ph]) => (
      <Sect key={k} title={l}><List p={k} ph={ph} /></Sect>
    ))}
  </>
);
const Special = () => (
  <>
    <Sect title="Event">
      <div className="row2">
        <label className="f">Event <Txt p="event" ph="e.g. Family dinner" label="Event" /></label>
        <label className="f">Date <Txt p="date" type="date" label="Date" /></label>
      </div>
    </Sect>
    {[["before", "Actions before"], ["during", "Actions during"], ["after", "Actions after"]].map(([k, l]) => <Sect key={k} title={l}><List p={k} /></Sect>)}
  </>
);

/* ---------------- PHQ-9 ---------------- */
export function CrisisSupport() {
  return (
    <section className="crisis" role="alert" aria-labelledby="crisis-h">
      <h3 id="crisis-h">You don&apos;t have to handle this alone</h3>
      <p>Thank you for answering honestly. Thoughts like these are worth talking about with someone today.</p>
      <ul className="ul">
        <li><b>In the US:</b> call or text <a href="tel:988">988</a> (Suicide &amp; Crisis Lifeline), any time, day or night. You can also chat at <a href="https://988lifeline.org" target="_blank" rel="noopener noreferrer">988lifeline.org</a>.</li>
        <li><b>If you might act on these thoughts or are in danger now:</b> call <a href="tel:911">911</a> or go to the nearest emergency room.</li>
        <li><b>Outside the US:</b> call your local emergency number.</li>
        <li>Let your doctor or a trusted person know how you&apos;ve been feeling.</li>
      </ul>
      <p className="sm-t" style={{ margin: 0 }}>Spoonful doesn&apos;t share these answers with anyone, including moderators.</p>
    </section>
  );
}

function PhqResult() {
  const { rec } = useEditor();
  const r = phq9Score(rec);
  return (
    <div className="phq-score" aria-live="polite">
      <span><small>Total score</small><b>{r.score}<span className="mute"> / 27</span></b></span>
      <span><small>{r.complete ? "Severity" : "Answered"}</small><b>{r.complete ? r.severity : `${r.answered} of 9`}</b></span>
    </div>
  );
}

function Phq() {
  const { rec } = useEditor();
  const r = phq9Score(rec);
  return (
    <div className="two">
      <div className="stackv">
        <Sect title="Over the last 2 weeks, how often have you been bothered by any of the following problems?">
          <ol className="phq">
            {PHQ9_ITEMS.map((text, i) => (
              <li key={i}>
                <p id={`phq-q${i}`}>{text}</p>
                <Chips p={`q.${i}`} options={PHQ9_OPTIONS} labelledBy={`phq-q${i}`} />
                {i === 8 && (r.item9 ?? 0) > 0 ? <CrisisSupport /> : null}
              </li>
            ))}
          </ol>
        </Sect>
        {r.score > 0 ? (
          <Sect title="If you checked off any problems, how difficult have these problems made it for you to do your work, take care of things at home, or get along with other people?">
            <Chips p="diff" options={PHQ9_DIFFICULTY} />
          </Sect>
        ) : null}
      </div>
      <aside className="card sum">
        <h3>Your result</h3>
        <PhqResult />
        {(r.item9 ?? 0) > 0 ? <p className="err" style={{ margin: 0 }}><b>Please see the support information under question 9.</b></p> : null}
        <p className="sm-t" style={{ margin: 0 }}>
          Scores: 0–4 minimal, 5–9 mild, 10–14 moderate, 15–19 moderately severe, 20–27 severe. Scores of 10 or more are a common reason to follow up with a clinician.
        </p>
        <p className="sm-t mute" style={{ margin: 0 }}>This is a screening tool, not a diagnosis. Take your result to your doctor, who can look at it alongside everything else. Fibromyalgia symptoms like poor sleep and tiredness can raise the score.</p>
        <p className="sm-t mute" style={{ margin: 0 }}>PHQ-9 developed by Drs. Robert L. Spitzer, Janet B.W. Williams, Kurt Kroenke and colleagues, with an educational grant from Pfizer Inc. No permission required to reproduce, translate, display or distribute.</p>
      </aside>
    </div>
  );
}

/* ---------------- FPQ ---------------- */
function FpqQuestion({ p, id, text, n }: { p: string; id: string; text: string; n: number }) {
  return (
    <li value={n}>
      <p id={id}>…{text}</p>
      <Chips p={p} options={FPQ_OPTIONS} labelledBy={id} />
    </li>
  );
}
function Fpq() {
  const { rec } = useEditor();
  const f = fpqScore(rec);
  const show = (label: string, x: { score: number | null; answered: number; of: number } | null) =>
    x ? <span><small>{label}</small><b>{x.score == null ? `${x.answered} of ${x.of}` : <>{x.score}<span className="mute"> / 100</span></>}</b></span> : null;
  return (
    <div className="two">
      <div className="stackv">
        <Sect title="Over the past 4 weeks, to what extent did you experience difficulty due to your illness, …"
          sub="If you haven't done an activity in the past 4 weeks, answer as if you had tried to do it.">
          <ol className="phq">{FPQ_ITEMS.map(([text], i) => <FpqQuestion key={i} p={`s.${i}`} id={`fpq-s${i}`} text={text.replace(/^./, (c) => c.toLowerCase())} n={i + 1} />)}</ol>
        </Sect>
        <Sect title="Are you currently working at a job or continuing vocational or academic education (e.g., school, vocational high school, university)?"
          sub="Even if you are currently sick or on medical leave, if you hold a job, your working life counts as ongoing.">
          <Chips p="work" options={["Yes", "No"]} />
        </Sect>
        {f.working ? (
          <Sect title="Over the past 4 weeks, to what extent did you experience difficulty at work due to your illness, …">
            <ol className="phq">{FPQ_WORK_ITEMS.map((text, i) => <FpqQuestion key={i} p={`w.${i}`} id={`fpq-w${i}`} text={text.replace(/^./, (c) => c.toLowerCase())} n={i + 24} />)}</ol>
          </Sect>
        ) : null}
      </div>
      <aside className="card sum">
        <h3>Your scores</h3>
        <div className="phq-score" aria-live="polite">{show("Social life", f.social)}{show("Daily life", f.daily)}{show("Work", f.work)}</div>
        <p className="sm-t" style={{ margin: 0 }}>Each scale runs from 0 to 100. 100 means no restriction; lower scores mean fibromyalgia is limiting that part of life more. A scale is scored once all its questions are answered.</p>
        <p className="sm-t mute" style={{ margin: 0 }}>There are no official cut-offs. The FPQ is most useful for seeing change over time, so try taking it every 4 weeks.</p>
        <p className="sm-t mute" style={{ margin: 0 }}>FPQ: Farin E, Ullrich A, Hauer J. Health and Quality of Life Outcomes 2013;11:135. Wording from the English translation of the Turkish validation form (Altan L, et al. Eur J Rheumatol 2018;5(1):40-44).</p>
      </aside>
    </div>
  );
}

export const BODIES: Record<TrackerId, (p: BodyProps) => React.ReactNode> = {
  checkin: Checkin, flare: Flare, food: Food, activity: Activity, envelope: Envelope, symptoms: Symptoms,
  weekly: Weekly, mood: Mood, envprofile: EnvProfile, rating: Rating, targets: Targets, routines: Routines,
  relapse: Relapse, special: Special, phq: Phq, fpq: Fpq,
};

export function TrackerBody({ tracker, ...p }: BodyProps & { tracker: TrackerId }) {
  const B = BODIES[tracker];
  return <B {...p} />;
}
