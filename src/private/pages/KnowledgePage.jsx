import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import WorkspaceLayout from "../components/WorkspaceLayout";
import { businessLines } from "../workspaceData";
import { supabase } from "../../lib/supabase";

const TABLE = "workspace_knowledge";
const sources = [
  ["book", "Livro"], ["podcast", "Podcast"], ["video", "Vídeo"],
  ["article", "Artigo"], ["course", "Curso / formação"],
  ["conversation", "Conversa / mentoria"], ["other", "Outra fonte"],
];
const topics = ["Vendas", "Marketing", "Finanças", "Operações", "Gestão e liderança", "Estratégia", "Produção criativa", "Tecnologia", "Outro"];
const statuses = [
  ["saved", "Guardada"], ["to_apply", "Por aplicar"], ["testing", "Em teste"], ["applied", "Aplicada"],
];
const statusStyle = {
  saved: "border-white/10 bg-white/5 text-white/55",
  to_apply: "border-amber-400/20 bg-amber-400/10 text-amber-200",
  testing: "border-sky-400/20 bg-sky-400/10 text-sky-200",
  applied: "border-emerald-400/20 bg-emerald-400/10 text-emerald-200",
};
const inputClass = "w-full rounded-xl border border-white/10 bg-[#181818] px-3 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#B89A84] transition";
const primaryClass = "rounded-xl bg-[#B89A84] px-4 py-2.5 text-sm font-semibold text-[#151515] hover:bg-[#C9AD99] transition disabled:opacity-50 disabled:cursor-not-allowed";
const secondaryClass = "rounded-xl border border-white/10 px-3.5 py-2.5 text-sm text-white/65 hover:text-white hover:bg-white/5 transition disabled:opacity-40 disabled:cursor-not-allowed";
const panelClass = "rounded-2xl border border-white/[0.08] bg-white/[0.025]";

function today() {
  const d = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type).value).join("-");
}
function freshForm() {
  return {
    title: "", source_type: "book", source_title: "", source_author: "", source_reference: "",
    source_url: "", learned_on: today(), topic: "Vendas", business_line: "", insight: "",
    application: "", action_due: "", result: "", tags: "", status: "saved",
  };
}
function asForm(entry) {
  const form = freshForm();
  for (const key of Object.keys(form)) {
    if (key !== "tags") form[key] = entry[key] ?? "";
  }
  form.tags = (entry.tags || []).join(", ");
  return form;
}
function safeUrl(raw) {
  try {
    const url = new URL(raw);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}
function normalize(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function labelOf(options, key) {
  return options.find(([id]) => id === key)?.[1] || key;
}
function formatDate(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value + "T12:00:00"));
}
function sortEntries(entries) {
  return [...entries].sort((a, b) => b.learned_on.localeCompare(a.learned_on) || b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
}

function Field({ label, children, wide = false, hint }) {
  return (
    <label className={wide ? "block sm:col-span-2" : "block"}>
      <span className="block text-xs font-medium text-white/60 mb-2">{label}</span>
      {children}
      {hint && <span className="block text-xs text-white/35 mt-1.5">{hint}</span>}
    </label>
  );
}

export default function KnowledgePage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState(null);
  const [form, setForm] = useState(freshForm);
  const [busy, setBusy] = useState(false);
  const mutation = useRef(false);
  const editorRef = useRef(null);
  const firstFieldRef = useRef(null);
  const mounted = useRef(true);
  const [view, setView] = useState("all");
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [topicFilter, setTopicFilter] = useState("");
  const [lineFilter, setLineFilter] = useState("");

  const loadEntries = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const result = [];
      const pageSize = 500;
      for (let offset = 0; ; offset += pageSize) {
        const { data, error: fetchError } = await supabase.from(TABLE).select("*")
          .order("learned_on", { ascending: false }).order("created_at", { ascending: false })
          .order("id", { ascending: false }).range(offset, offset + pageSize - 1);
        if (fetchError) throw fetchError;
        result.push(...(data || []));
        if (!data || data.length < pageSize) break;
      }
      if (mounted.current) setEntries(sortEntries(result));
    } catch (e) {
      if (mounted.current) setLoadError(e.message || "Não foi possível carregar as aprendizagens.");
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    loadEntries();
    return () => { mounted.current = false; };
  }, [loadEntries]);

  useEffect(() => {
    if (editor !== null) {
      editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      firstFieldRef.current?.focus({ preventScroll: true });
    }
  }, [editor]);

  const counts = useMemo(() => {
    const active = entries.filter(entry => !entry.archived_at);
    return {
      all: active.length,
      saved: active.filter(entry => entry.status === "saved").length,
      to_apply: active.filter(entry => entry.status === "to_apply").length,
      testing: active.filter(entry => entry.status === "testing").length,
      applied: active.filter(entry => entry.status === "applied").length,
      archived: entries.length - active.length,
    };
  }, [entries]);

  const filtered = useMemo(() => {
    const query = normalize(search.trim());
    return entries.filter(entry => {
      if (view === "archived" ? !entry.archived_at : !!entry.archived_at) return false;
      if (view !== "all" && view !== "archived" && entry.status !== view) return false;
      if (sourceFilter && entry.source_type !== sourceFilter) return false;
      if (topicFilter && entry.topic !== topicFilter) return false;
      if (lineFilter === "general" ? !!entry.business_line : lineFilter && entry.business_line !== lineFilter) return false;
      const text = [
        entry.title, entry.source_title, entry.source_author, entry.source_reference,
        entry.topic, entry.insight, entry.application, entry.result, ...(entry.tags || []),
      ].join(" ");
      return !query || normalize(text).includes(query);
    });
  }, [entries, view, search, sourceFilter, topicFilter, lineFilter]);

  function startEditor(entry) {
    if (mutation.current) return;
    if (editor !== null && !window.confirm("Descartar alterações não guardadas?")) return;
    setError("");
    setNotice("");
    setForm(entry ? asForm(entry) : freshForm());
    setEditor(entry ? entry.id : "new");
  }

  function cancelEditor() {
    if (mutation.current) return;
    setEditor(null);
    setError("");
  }

  function change(key, value) {
    setForm(previous => ({ ...previous, [key]: value }));
  }

  async function save(event) {
    event.preventDefault();
    if (mutation.current || editor === null) return;
    setError("");
    setNotice("");
    const tags = [...new Set(form.tags.split(",").map(tag => tag.trim()).filter(Boolean))];
    if (!form.title.trim() || !form.source_title.trim() || !form.insight.trim()) {
      setError("Preenche o título, a fonte e a aprendizagem.");
      return;
    }
    if (form.source_url.trim() && !safeUrl(form.source_url.trim())) {
      setError("O link da fonte tem de começar por https:// ou http://.");
      return;
    }
    if (form.status !== "saved" && !form.application.trim()) {
      setError("Define como vais aplicar a aprendizagem antes de avançar o estado.");
      return;
    }
    if (tags.length > 20) {
      setError("Podes usar até 20 etiquetas por aprendizagem.");
      return;
    }
    const optional = key => form[key].trim() || null;
    const payload = {
      title: form.title.trim(), source_type: form.source_type, source_title: form.source_title.trim(),
      source_author: optional("source_author"), source_reference: optional("source_reference"),
      source_url: form.source_url.trim() ? safeUrl(form.source_url.trim()) : null,
      learned_on: form.learned_on, topic: form.topic, business_line: form.business_line || null,
      insight: form.insight.trim(), application: optional("application"), action_due: form.action_due || null,
      result: optional("result"), status: form.status, tags, updated_at: new Date().toISOString(),
    };
    mutation.current = true;
    setBusy(true);
    try {
      const request = editor === "new"
        ? supabase.from(TABLE).insert(payload)
        : supabase.from(TABLE).update(payload).eq("id", editor);
      const { data, error: saveError } = await request.select("*").single();
      if (saveError) throw saveError;
      setEntries(previous => sortEntries([...previous.filter(entry => entry.id !== data.id), data]));
      setNotice(editor === "new" ? "Aprendizagem guardada." : "Alterações guardadas.");
      setEditor(null);
      setView(data.archived_at ? "archived" : "all");
      setSearch("");
      setSourceFilter("");
      setTopicFilter("");
      setLineFilter("");
    } catch (e) {
      setError(e.message || "Não foi possível guardar a aprendizagem.");
    } finally {
      mutation.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function toggleArchive(entry) {
    if (mutation.current || editor !== null) return;
    mutation.current = true;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const archivedAt = entry.archived_at ? null : new Date().toISOString();
      const { data, error: archiveError } = await supabase.from(TABLE)
        .update({ archived_at: archivedAt, updated_at: new Date().toISOString() })
        .eq("id", entry.id).select("*").single();
      if (archiveError) throw archiveError;
      setEntries(previous => sortEntries(previous.map(item => item.id === entry.id ? data : item)));
      setNotice(archivedAt ? "Aprendizagem arquivada. Podes recuperá-la em Arquivo." : "Aprendizagem recuperada.");
    } catch (e) {
      setError(e.message || "Não foi possível atualizar o arquivo.");
    } finally {
      mutation.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  const tabs = [["all", "Todas"], ["saved", "Guardadas"], ["to_apply", "Por aplicar"], ["testing", "Em teste"], ["applied", "Aplicadas"], ["archived", "Arquivo"]];
  const filteredByFields = !!(search || sourceFilter || topicFilter || lineFilter);

  return (
    <WorkspaceLayout title="Conhecimento" eyebrow="Aprendizagem & execução">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-7">
        <p className="text-sm text-white/50 max-w-xl">Guarda as ideias que aprendes e acompanha a sua aplicação na Prisma.</p>
        <button type="button" className={primaryClass + " shrink-0"} onClick={() => startEditor(null)} disabled={busy || loading || !!loadError}>
          + Nova aprendizagem
        </button>
      </div>

      {loadError && <div role="alert" className="mb-5 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200 flex flex-wrap items-center justify-between gap-3">
        <span>Não foi possível carregar a biblioteca. {loadError}</span>
        <button type="button" className={secondaryClass} onClick={loadEntries}>Tentar novamente</button>
      </div>}
      {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{notice}</p>}
      {error && editor === null && <p role="alert" className="mb-5 rounded-xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">{error}</p>}

      {editor !== null && <section ref={editorRef} className={panelClass + " p-5 sm:p-6 mb-8 scroll-mt-36"} aria-label="Editor de aprendizagem">
        <div className="flex items-center justify-between gap-3 mb-5">
          <h2 className="font-semibold text-lg">{editor === "new" ? "Nova aprendizagem" : "Editar aprendizagem"}</h2>
          <button type="button" className={secondaryClass} onClick={cancelEditor} disabled={busy}>Cancelar</button>
        </div>
        <form onSubmit={save} className="space-y-6">
          <fieldset disabled={busy} className="grid sm:grid-cols-2 gap-4 min-w-0">
            <Field label="Título da aprendizagem *" wide>
              <input ref={firstFieldRef} className={inputClass} required maxLength={200} value={form.title} onChange={e => change("title", e.target.value)} placeholder="Ex.: Taxa de conversão de reuniões em vendas" />
            </Field>
            <Field label="Tipo de fonte">
              <select className={inputClass} value={form.source_type} onChange={e => change("source_type", e.target.value)}>
                {sources.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </Field>
            <Field label="Fonte *">
              <input className={inputClass} required maxLength={300} value={form.source_title} onChange={e => change("source_title", e.target.value)} placeholder="Nome do livro, podcast ou formação" />
            </Field>
            <Field label="Autor / convidado">
              <input className={inputClass} maxLength={300} value={form.source_author} onChange={e => change("source_author", e.target.value)} />
            </Field>
            <Field label="Referência (episódio, capítulo, página ou minuto)">
              <input className={inputClass} maxLength={300} value={form.source_reference} onChange={e => change("source_reference", e.target.value)} placeholder="Ex.: Ep. 24 · 18:32 / pág. 62" />
            </Field>
            <Field label="Link da fonte">
              <input className={inputClass} type="url" maxLength={2000} value={form.source_url} onChange={e => change("source_url", e.target.value)} placeholder="https://…" />
            </Field>
            <Field label="Data da aprendizagem">
              <input className={inputClass} type="date" required value={form.learned_on} onChange={e => change("learned_on", e.target.value)} />
            </Field>
            <Field label="Área de conhecimento">
              <select className={inputClass} value={form.topic} onChange={e => change("topic", e.target.value)}>
                {topics.map(topic => <option key={topic}>{topic}</option>)}
              </select>
            </Field>
            <Field label="Ramo do negócio">
              <select className={inputClass} value={form.business_line} onChange={e => change("business_line", e.target.value)}>
                <option value="">Transversal à Prisma</option>
                {businessLines.map(line => <option key={line.id} value={line.id}>{line.name}</option>)}
              </select>
            </Field>
            <Field label="O que aprendi? *" wide>
              <textarea className={inputClass + " resize-y"} rows={5} required maxLength={20000} value={form.insight} onChange={e => change("insight", e.target.value)} placeholder="Regista a ideia pelas tuas próprias palavras." />
            </Field>
            <Field label="Como vou aplicar isto ao negócio?" wide hint="Uma decisão, experiência ou mudança concreta.">
              <textarea className={inputClass + " resize-y"} rows={4} maxLength={20000} value={form.application} onChange={e => change("application", e.target.value)} placeholder="Ex.: Testar um novo guião comercial e medir a conversão." />
            </Field>
            <Field label="Estado de aplicação">
              <select className={inputClass} value={form.status} onChange={e => change("status", e.target.value)}>
                {statuses.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </Field>
            <Field label="Prazo / data de revisão">
              <input className={inputClass} type="date" value={form.action_due} onChange={e => change("action_due", e.target.value)} />
            </Field>
            <Field label="Resultados e conclusões" wide>
              <textarea className={inputClass + " resize-y"} rows={3} maxLength={20000} value={form.result} onChange={e => change("result", e.target.value)} placeholder="O que mudou? Funcionou? Que métricas ou evidências tens?" />
            </Field>
            <Field label="Etiquetas (separadas por vírgulas)" wide>
              <input className={inputClass} maxLength={1000} value={form.tags} onChange={e => change("tags", e.target.value)} placeholder="Ex.: closing, pipeline, margem" />
            </Field>
          </fieldset>
          {error && <p role="alert" className="text-sm text-red-200">{error}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" className={secondaryClass} disabled={busy} onClick={cancelEditor}>Cancelar</button>
            <button type="submit" className={primaryClass} disabled={busy}>{busy ? "A guardar…" : editor === "new" ? "Guardar aprendizagem" : "Guardar alterações"}</button>
          </div>
        </form>
      </section>}

      <div className="flex flex-wrap gap-2 mb-5" aria-label="Filtrar por estado">
        {tabs.map(([id, label]) => <button key={id} type="button" aria-pressed={view === id}
          className={"rounded-full border px-3.5 py-2 text-sm transition " + (view === id ? "border-[#B89A84] bg-[#B89A84]/15 text-[#D4B8A4]" : "border-white/10 text-white/45 hover:text-white")}
          onClick={() => setView(id)}>
          {label} <span className="ml-1.5 text-xs opacity-70">{loading ? "…" : counts[id]}</span>
        </button>)}
      </div>
      <div className={panelClass + " p-4 mb-5"}>
        <div className="grid sm:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_1fr_1fr_1fr] gap-3">
          <input className={inputClass} type="search" aria-label="Pesquisar aprendizagens" placeholder="Pesquisar notas, fontes, etiquetas…" value={search} onChange={e => setSearch(e.target.value)} />
          <select className={inputClass} aria-label="Filtrar por tipo de fonte" value={sourceFilter} onChange={e => setSourceFilter(e.target.value)}>
            <option value="">Todas as fontes</option>
            {sources.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <select className={inputClass} aria-label="Filtrar por área de conhecimento" value={topicFilter} onChange={e => setTopicFilter(e.target.value)}>
            <option value="">Todas as áreas</option>
            {topics.map(topic => <option key={topic}>{topic}</option>)}
          </select>
          <select className={inputClass} aria-label="Filtrar por ramo do negócio" value={lineFilter} onChange={e => setLineFilter(e.target.value)}>
            <option value="">Todos os ramos</option>
            <option value="general">Transversal à Prisma</option>
            {businessLines.map(line => <option key={line.id} value={line.id}>{line.name}</option>)}
          </select>
        </div>
        {filteredByFields && <button type="button" className="mt-3 text-xs text-[#B89A84] hover:text-white" onClick={() => {
          setSearch(""); setSourceFilter(""); setTopicFilter(""); setLineFilter("");
        }}>Limpar pesquisa e filtros</button>}
      </div>

      {loading ? <p className="py-16 text-center text-sm text-white/40">A carregar biblioteca…</p> : loadError ? null : filtered.length === 0 ? (
        <div className="border border-dashed border-white/10 rounded-2xl px-6 py-14 text-center">
          <p className="text-white/65 font-medium">{counts.all === 0 && view === "all" && !filteredByFields ? "Ainda não tens aprendizagens guardadas." : "Sem aprendizagens nesta vista."}</p>
          {counts.all === 0 && view === "all" && !filteredByFields && editor === null && <button type="button" className={primaryClass + " mt-5"} disabled={busy} onClick={() => startEditor(null)}>Guardar a primeira aprendizagem</button>}
        </div>
      ) : (
        <>
          <p className="text-xs text-white/40 mb-3">{filtered.length} {filtered.length === 1 ? "aprendizagem" : "aprendizagens"}</p>
          <div className="grid xl:grid-cols-2 gap-4 items-start">
            {filtered.map(entry => <KnowledgeCard key={entry.id} entry={entry} onEdit={() => startEditor(entry)} onArchive={() => toggleArchive(entry)} busy={busy || editor !== null} />)}
          </div>
        </>
      )}
    </WorkspaceLayout>
  );
}

function KnowledgeCard({ entry, onEdit, onArchive, busy }) {
  const line = businessLines.find(item => item.id === entry.business_line);
  const sourceUrl = safeUrl(entry.source_url);
  const isOverdue = !!entry.action_due && entry.action_due < today() && entry.status !== "applied" && !entry.archived_at;
  return (
    <article className={panelClass + " p-5 sm:p-6 min-w-0"}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <span className="text-xs text-[#B89A84]">{entry.topic} · {line ? line.name : "Transversal"}</span>
        <span className={"text-[11px] border rounded-full px-2.5 py-1 " + (statusStyle[entry.status] || statusStyle.saved)}>{labelOf(statuses, entry.status)}</span>
      </div>
      <h2 className="font-semibold text-lg leading-snug break-words">{entry.title}</h2>
      <div className="mt-2 text-xs text-white/45 space-y-1 break-words">
        <p>{labelOf(sources, entry.source_type)} · {sourceUrl ? <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[#B89A84] hover:underline">{entry.source_title} ↗</a> : entry.source_title}</p>
        {(entry.source_author || entry.source_reference) && <p>{[entry.source_author, entry.source_reference].filter(Boolean).join(" · ")}</p>}
        <p>{formatDate(entry.learned_on)}</p>
      </div>
      <div className="mt-5 space-y-4">
        <div>
          <p className="text-xs text-white/45 font-medium mb-1.5">Aprendizagem</p>
          <p className="text-sm leading-relaxed text-white/80 whitespace-pre-wrap break-words">{entry.insight}</p>
        </div>
        {entry.application && <div className="rounded-xl border border-[#B89A84]/20 bg-[#B89A84]/5 p-3.5">
          <p className="text-xs font-medium text-[#C9AD99] mb-1.5">Aplicação no negócio</p>
          <p className="text-sm leading-relaxed text-white/75 whitespace-pre-wrap break-words">{entry.application}</p>
        </div>}
        {entry.action_due && <p className={"text-xs " + (isOverdue ? "text-amber-200" : "text-white/45")}>{isOverdue ? "Prazo ultrapassado:" : "Revisão:"} {formatDate(entry.action_due)}</p>}
        {entry.result && <div>
          <p className="text-xs text-white/45 font-medium mb-1.5">Resultados</p>
          <p className="text-sm leading-relaxed text-white/75 whitespace-pre-wrap break-words">{entry.result}</p>
        </div>}
        {!!entry.tags?.length && <div className="flex flex-wrap gap-1.5">{entry.tags.map(tag => <span key={tag} className="rounded-full border border-white/10 px-2 py-1 text-[11px] text-white/45 break-all max-w-full">{tag}</span>)}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-white/[0.06]">
        <button type="button" className={secondaryClass} onClick={onEdit} disabled={busy}>Editar</button>
        <button type="button" className={secondaryClass} onClick={onArchive} disabled={busy}>{entry.archived_at ? "Recuperar" : "Arquivar"}</button>
      </div>
    </article>
  );
}
