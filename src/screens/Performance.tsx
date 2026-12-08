import { useMemo, useState } from 'react';
import { Trophy, Plus, Check, Trash2, Pencil, MapPin, Info } from 'lucide-react';
import type { Competition } from '../types';
import { useStore } from '../store/useStore';
import { useDays } from '../store/selectors';
import { addDays, formatDay, rangeKeys, todayKey } from '../lib/dates';
import { isMinor } from '../lib/energy';
import { SPORT_GUIDANCE, competitionPlan } from '../lib/guidance';
import { BackBar, Confirm, Empty, Sheet, TextField } from '../components/ui';
import { daysUntil } from './Home';
import { swimDist } from './Activity';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Athlete performance hub: competitions with countdown, checklist and race-day plan, weekly summary and sport guidance. */
export function Performance() {
  const { competitions, profile, toggleChecklistItem, deleteCompetition, setChecklist } = useStore();
  const today = todayKey();
  const [edit, setEdit] = useState<Competition | 'new' | null>(null);
  const [del, setDel] = useState<Competition | null>(null);
  const [newItem, setNewItem] = useState('');
  const upcoming = useMemo(() => competitions.filter((c) => c.date >= today).sort((a, b) => a.date.localeCompare(b.date)), [competitions, today]);
  const past = useMemo(() => competitions.filter((c) => c.date < today).sort((a, b) => b.date.localeCompare(a.date)), [competitions, today]);
  const next = upcoming[0];
  const keys = useMemo(() => rangeKeys(addDays(today, -1), 7), [today]);
  const week = useDays(keys);
  const sport = SPORT_GUIDANCE[profile.sport === 'triathlon' ? 'triathlon' : profile.sport] ?? SPORT_GUIDANCE.other;

  // Weekly summary: only metrics with recorded data are shown; nothing is filled in.
  const sessions = week.flatMap((d) => d.workouts);
  const hours = sessions.reduce((a, w) => a + w.durationMin, 0) / 60;
  const swimKm = sessions.filter((w) => w.type === 'swim').reduce((a, w) => a + (w.distanceKm ?? 0), 0);
  const sleepDays = week.filter((d) => d.merged.sleepMin);
  const loggedDays = week.filter((d) => d.entries.length);
  const proteinKg = profile.weightKg && loggedDays.length ? avg(loggedDays.map((d) => d.totals.protein)) / profile.weightKg : undefined;
  const trainLogged = loggedDays.filter((d) => d.dayType !== 'rest');
  const carbKg = profile.weightKg && trainLogged.length ? avg(trainLogged.map((d) => d.totals.carbs)) / profile.weightKg : undefined;
  const waterDays = week.filter((d) => d.waterMl > 0);

  return (
    <div className="screen">
      <BackBar title="Performance" right={<button className="btn ghost sm" onClick={() => setEdit('new')}><Plus size={16} /> Event</button>} />
      <div className="stack">
        {next ? (
          <section className="card" aria-label="Next competition">
            <div className="card-h"><h2>Next competition</h2><button className="icon-btn" style={{ width: 32, height: 32 }} aria-label={`Edit ${next.name}`} onClick={() => setEdit(next)}><Pencil size={16} /></button></div>
            <div className="row" style={{ alignItems: 'flex-end' }}>
              <div className="grow" style={{ minWidth: 0 }}>
                <div style={{ font: '650 18px/1.25 var(--font-display)' }}>{next.name}</div>
                <div className="faint" style={{ fontSize: 13 }}>{formatDay(next.date)}{next.time ? ` · ${next.time}` : ''}{next.location ? <> · <MapPin size={12} style={{ verticalAlign: -1 }} /> {next.location}</> : ''}</div>
                {next.events && <div className="muted" style={{ fontSize: 14, marginTop: 4 }}>{next.events}</div>}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="countdown">{daysUntil(next.date) === 0 ? 'Today' : daysUntil(next.date)}</div>
                {daysUntil(next.date) > 0 && <div className="faint" style={{ fontSize: 12 }}>{daysUntil(next.date) === 1 ? 'day to go' : 'days to go'}</div>}
              </div>
            </div>
            <div className="divider" />
            <div className="eyebrow" style={{ marginBottom: 4 }}>Preparation checklist · {next.checklist.filter((i) => i.done).length}/{next.checklist.length}</div>
            <div role="list">
              {next.checklist.map((i) => (
                <div key={i.id} className="row" role="listitem" style={{ gap: 0 }}>
                  <button className="check grow" role="checkbox" aria-checked={i.done} onClick={() => toggleChecklistItem(next.id, i.id)}>
                    <span className="box">{i.done && <Check size={14} strokeWidth={3} />}</span><span className="t">{i.text}</span>
                  </button>
                  <button className="icon-btn" style={{ width: 32, height: 32 }} aria-label={`Remove “${i.text}”`} onClick={() => setChecklist(next.id, next.checklist.filter((x) => x.id !== i.id))}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
            <form className="row" style={{ marginTop: 8, gap: 8 }} onSubmit={(e) => { e.preventDefault(); const t = newItem.trim(); if (!t) return; setChecklist(next.id, [...next.checklist, { id: `c${Date.now()}`, text: t.slice(0, 120), done: false }]); setNewItem(''); }}>
              <input className="input grow" value={newItem} maxLength={120} onChange={(e) => setNewItem(e.target.value)} placeholder="Add a checklist item" aria-label="New checklist item" />
              <button className="btn" type="submit" disabled={!newItem.trim()}>Add</button>
            </form>
          </section>
        ) : (
          <div className="card"><Empty icon={<Trophy size={26} />} title="No competitions scheduled" body="Add a meet, race or match to get a countdown, a preparation checklist and a race-day fuelling plan." action={<button className="btn sm primary" onClick={() => setEdit('new')}><Plus size={15} /> Add competition</button>} /></div>
        )}

        {next && (
          <section className="card" aria-label="Competition-day plan">
            <div className="card-h"><h2>Competition-day plan</h2><span className="faint" style={{ fontSize: 12 }}>{next.time ? `Start ${next.time}` : 'Add a start time for clock times'}</span></div>
            <div className="timeline">
              {competitionPlan(profile.weightKg, next.time).map((s) => (
                <div key={s.when} className="step"><span className="when">{s.when}</span><span>{s.what}</span></div>
              ))}
            </div>
            <div className="callout" style={{ marginTop: 10 }}><Info size={15} /><span>General educational guidance from sports-nutrition position stands (ACSM 2016, IOC 2018), not medical advice. Try new foods in training, never on race day.{isMinor(profile) ? ' For young athletes these are broad ranges; a sports dietitian, doctor or coach can tailor them.' : ''}</span></div>
          </section>
        )}

        {upcoming.length > 1 && (
          <section className="card flush" aria-label="Upcoming competitions">
            <div className="card-h" style={{ padding: '12px 14px 4px' }}><h2>Schedule</h2></div>
            {upcoming.slice(1).map((c) => (
              <button key={c.id} className="li" onClick={() => setEdit(c)}>
                <span className="ico" style={{ color: 'var(--fat)' }}><Trophy size={16} /></span>
                <div className="grow" style={{ minWidth: 0 }}><div className="t">{c.name}</div><div className="s">{formatDay(c.date)}{c.location ? ` · ${c.location}` : ''}</div></div>
                <span className="r num">{daysUntil(c.date)} d</span>
              </button>
            ))}
          </section>
        )}

        <section className="card" aria-label="Weekly performance summary">
          <div className="card-h"><h2>Weekly summary</h2><span className="faint" style={{ fontSize: 12 }}>Last 7 complete days</span></div>
          <div className="kv"><span>Sessions</span><span>{sessions.length ? `${sessions.length} · ${hours.toFixed(1)} h` : 'None recorded'}</span></div>
          {swimKm > 0 && <div className="kv"><span>Swim distance</span><span>{swimDist(swimKm, profile.units)}</span></div>}
          <div className="kv"><span>Average sleep</span><span>{sleepDays.length ? `${(avg(sleepDays.map((d) => d.merged.sleepMin!.value)) / 60).toFixed(1)} h (${sleepDays.length} nights)` : 'No sleep data'}</span></div>
          <div className="kv"><span>Protein</span><span>{proteinKg !== undefined ? `${proteinKg.toFixed(1)} g/kg a day` : 'Not enough data'}</span></div>
          <div className="kv"><span>Carbs on training days</span><span>{carbKg !== undefined ? `${carbKg.toFixed(1)} g/kg` : 'Not enough data'}</span></div>
          <div className="kv"><span>Hydration</span><span>{waterDays.length ? `${Math.round(avg(waterDays.map((d) => d.waterMl / d.targets.waterMl)) * 100)}% of target (${waterDays.length} days)` : 'No water logged'}</span></div>
          <div className="hint" style={{ marginTop: 6 }}>Only recorded data is used. Missing days are left out, not counted as zero.</div>
        </section>

        <section className="card" aria-label="Sport-specific fueling">
          <div className="card-h"><h2>{sport.title}: fueling notes</h2></div>
          <ul className="muted" style={{ margin: 0, paddingLeft: 18, fontSize: 14, display: 'grid', gap: 6 }}>{sport.points.map((p) => <li key={p}>{p}</li>)}</ul>
          <div className="hint" style={{ marginTop: 8 }}>Change your sport in Sport & training. Educational guidance, not medical advice.</div>
        </section>

        {past.length > 0 && (
          <section className="card flush" aria-label="Past competitions">
            <div className="card-h" style={{ padding: '12px 14px 4px' }}><h2>Past competitions</h2></div>
            {past.map((c) => (
              <div key={c.id} className="li">
                <div className="grow" style={{ minWidth: 0 }}><div className="t">{c.name}</div><div className="s">{formatDay(c.date)}</div></div>
                <button className="icon-btn" aria-label={`Delete ${c.name}`} onClick={() => setDel(c)}><Trash2 size={16} /></button>
              </div>
            ))}
          </section>
        )}
      </div>
      {edit && <CompetitionSheet comp={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} onDelete={(c) => { setEdit(null); setDel(c); }} />}
      {del && <Confirm title={`Delete ${del.name}?`} body="You can undo this for a few seconds afterwards." confirmLabel="Delete" danger onCancel={() => setDel(null)} onConfirm={() => { deleteCompetition(del.id); setDel(null); }} />}
    </div>
  );
}

function CompetitionSheet({ comp, onClose, onDelete }: { comp?: Competition; onClose(): void; onDelete(c: Competition): void }) {
  const save = useStore((s) => s.saveCompetition);
  const today = todayKey();
  const [name, setName] = useState(comp?.name ?? '');
  const [date, setDate] = useState(comp?.date ?? addDays(today, 14));
  const [time, setTime] = useState(comp?.time ?? '');
  const [location, setLocation] = useState(comp?.location ?? '');
  const [events, setEvents] = useState(comp?.events ?? '');
  const [err, setErr] = useState<string | null>(null);
  const submit = () => {
    if (!name.trim()) return setErr('Give the competition a name.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setErr('Choose a date.');
    save({ id: comp?.id, name: name.trim(), date, time: time || undefined, location: location.trim() || undefined, events: events.trim() || undefined });
    onClose();
  };
  return (
    <Sheet title={comp ? 'Edit competition' : 'Add competition'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <TextField label="Name" value={name} onChange={setName} placeholder="e.g. Regional Championships" />
        <div className="grid2">
          <label className="field"><span>Date</span><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="field"><span>First start <span className="faint">· optional</span></span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <TextField label="Location" value={location} onChange={setLocation} optional />
        <TextField label="Events" value={events} onChange={setEvents} optional placeholder="e.g. 100 m free, 200 m IM" maxLength={160} />
        <div className="hint">The competition date is marked as a competition day, which raises that day’s fuelling targets.</div>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="btn primary block" type="submit">{comp ? 'Save' : 'Add competition'}</button>
        {comp && <button type="button" className="btn danger block" onClick={() => onDelete(comp)}><Trash2 size={16} /> Delete</button>}
      </form>
    </Sheet>
  );
}
