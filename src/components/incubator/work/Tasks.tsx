import { useState } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { pick } from "@/lib/i18n";
import { isOverdue, PRIORITY_LABEL, STATUS_LABEL, type Task, type TaskStatus } from "@/lib/incubator-work";
import type { Venture } from "@/lib/incubator";
import { goalCtx, newId, updateWork, useIncubator, useToday, workOf } from "./store";
import { btnPrimary, card, input, label, mini } from "./ui-classes";

const COLS: TaskStatus[] = ["todo", "doing", "done"];
const PRIO_DOT: Record<Task["priority"], string> = { 1: "bg-red-700", 2: "bg-brass", 3: "bg-fog" };

/** Papan tugas 3 kolom. `only` = satu usaha; tanpa `only` = semua usaha (form tambah memilih usaha). */
export default function TasksBoard({ ventures, only }: { ventures: Venture[]; only?: Venture }) {
  const { lang } = useLang();
  const s = useIncubator();
  const today = useToday();
  const scope = only ? [only] : ventures;
  const [venture, setVenture] = useState(only?.key ?? ventures[0]?.key ?? "");
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [prio, setPrio] = useState<Task["priority"]>(2);

  const goals = goalCtx(s).goals;
  const rows = scope.flatMap((v) => workOf(s, v.key).tasks.map((t) => ({ v, t })));
  const target = only?.key ?? venture;

  const add = () => {
    if (!title.trim() || !target) return;
    updateWork(target, (w) => ({ ...w, tasks: [...w.tasks, { id: newId(), title: title.trim(), status: "todo", priority: prio, ...(due ? { due } : {}) }] }));
    setTitle("");
    setDue("");
  };
  const patch = (key: string, id: string, p: Partial<Task>) => updateWork(key, (w) => ({ ...w, tasks: w.tasks.map((t) => (t.id === id ? { ...t, ...p } : t)) }));
  const remove = (key: string, id: string) => updateWork(key, (w) => ({ ...w, tasks: w.tasks.filter((t) => t.id !== id) }));
  const move = (key: string, t: Task, d: -1 | 1) => patch(key, t.id, { status: COLS[Math.max(0, Math.min(2, COLS.indexOf(t.status) + d))] });

  return (
    <div className="space-y-4">
      <form
        className={`${card} flex flex-wrap items-end gap-2`}
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        {!only && (
          <label className="block">
            <span className={label}>Usaha</span>
            <select className={input} value={venture} onChange={(e) => setVenture(e.target.value)}>
              {ventures.map((v) => (
                <option key={v.key} value={v.key}>{pick(v.title, lang)}</option>
              ))}
            </select>
          </label>
        )}
        <label className="block min-w-[12rem] flex-1">
          <span className={label}>Tugas baru</span>
          <input className={input} value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} placeholder="Mis. Riset 10 calon pelanggan" />
        </label>
        <label className="block">
          <span className={label}>Tenggat</span>
          <input type="date" className={input} value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <label className="block">
          <span className={label}>Prioritas</span>
          <select className={input} value={prio} onChange={(e) => setPrio(Number(e.target.value) as Task["priority"])}>
            {([1, 2, 3] as const).map((p) => (
              <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>
            ))}
          </select>
        </label>
        <button type="submit" className={btnPrimary} disabled={!title.trim()}>+ Tugas</button>
      </form>

      <div className="grid gap-3 md:grid-cols-3">
        {COLS.map((c) => {
          const col = rows.filter((r) => r.t.status === c).sort((a, b) => a.t.priority - b.t.priority || (a.t.due ?? "9").localeCompare(b.t.due ?? "9"));
          return (
            <section key={c} className=" border border-fog bg-fog/20 p-3">
              <h3 className="mb-2 flex justify-between text-xs font-bold uppercase tracking-[0.15em]">
                {STATUS_LABEL[c]} <span className="text-umber">{col.length}</span>
              </h3>
              <ul className="space-y-2">
                {col.map(({ v, t }) => {
                  const late = !!today && isOverdue(t, today);
                  return (
                    <li key={t.id} className=" border border-fog bg-paper p-2.5 text-sm">
                      <div className="flex items-start gap-2">
                        <span aria-hidden title={`Prioritas ${PRIORITY_LABEL[t.priority]}`} className={`mt-1.5 h-2 w-2 shrink-0 ${PRIO_DOT[t.priority]}`} />
                        <span className={`min-w-0 flex-1 break-words ${t.status === "done" ? "text-umber line-through" : ""}`}>{t.title}</span>
                      </div>
                      <p className="mt-1 text-[0.65rem] text-umber">
                        {!only && <>{pick(v.title, lang)} · </>}
                        {t.goal && goals.find((g) => g.id === t.goal) && <>↳ {goals.find((g) => g.id === t.goal)!.title} · </>}
                        {t.due ? <span className={late ? "font-bold text-red-800" : ""}>{late ? "Terlambat · " : ""}{t.due}</span> : "Tanpa tenggat"}
                      </p>
                      <div className="mt-1.5 flex gap-1">
                        <button type="button" className={mini} disabled={c === "todo"} onClick={() => move(v.key, t, -1)} aria-label="Mundur">‹</button>
                        <button type="button" className={mini} disabled={c === "done"} onClick={() => move(v.key, t, 1)} aria-label="Maju">›</button>
                        <button type="button" className={`${mini} ml-auto`} onClick={() => remove(v.key, t.id)}>Hapus</button>
                      </div>
                    </li>
                  );
                })}
                {!col.length && <li className="text-xs italic text-umber">Kosong.</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
