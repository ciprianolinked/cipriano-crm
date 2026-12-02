"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, CheckCircle2, ExternalLink, Eye, EyeOff, KeyRound, LoaderCircle, LockKeyhole, RefreshCw, ShieldAlert, Sparkles, Trash2, Zap } from "lucide-react";
import { fetchJson } from "@/lib/api-client";
import { DEFAULT_GEMINI_MODELS, GEMINI_MODELS, type GeminiModelId } from "@/lib/gemini-models";
import type { GeminiStatus } from "@/lib/ai-configuration";

const label = (id: string) => GEMINI_MODELS.find((model) => model.id === id)?.name ?? id;

export function GeminiSettings() {
  const [status, setStatus] = useState<GeminiStatus | null>(null);
  const [order, setOrder] = useState<GeminiModelId[]>([...DEFAULT_GEMINI_MODELS]);
  const [selected, setSelected] = useState<GeminiModelId[]>([...DEFAULT_GEMINI_MODELS]);
  const [enabled, setEnabled] = useState(true);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [adminToken, setAdminToken] = useState("");
  const [acknowledge, setAcknowledge] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"save" | "test" | "remove" | string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [testedModel, setTestedModel] = useState<string | null>(null);
  const activeModels = useMemo(() => order.filter((id) => selected.includes(id)), [order, selected]);
  const adminHeaders = status?.adminProtected ? { "x-ai-admin-token": adminToken } : undefined;

  useEffect(() => {
    let live = true;
    fetchJson<{ status: GeminiStatus }>("/api/ai/settings")
      .then((data) => {
        if (!live) return;
        setStatus(data.status);
        setEnabled(data.status.enabled);
        setSelected(data.status.models);
        setOrder([...data.status.models, ...DEFAULT_GEMINI_MODELS.filter((id) => !data.status.models.includes(id))]);
      })
      .catch((err) => { if (live) setError(err instanceof Error ? err.message : "Não foi possível carregar as configurações."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  function move(id: GeminiModelId, direction: -1 | 1) {
    setOrder((previous) => {
      const index = previous.indexOf(id);
      const target = index + direction;
      if (target < 0 || target >= previous.length) return previous;
      const next = [...previous];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setTestedModel(null);
  }

  async function test(models = activeModels, id = "test") {
    setError(""); setMessage(""); setTestedModel(null);
    if (!models.length) { setError("Selecione pelo menos um modelo para testar."); return; }
    setBusy(id);
    try {
      const result = await fetchJson<{ ok: boolean; model: string; attempts: string[]; message: string }>("/api/ai/settings/test", {
        method: "POST", headers: adminHeaders,
        body: JSON.stringify({ ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}), models }),
      });
      setTestedModel(result.model);
      setMessage(result.message);
      if (!apiKey.trim()) {
        const refreshed = await fetchJson<{ status: GeminiStatus }>("/api/ai/settings");
        setStatus(refreshed.status);
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Não foi possível testar a conexão."); }
    finally { setBusy(null); }
  }

  async function save() {
    setError(""); setMessage("");
    if (!activeModels.length) { setError("Selecione pelo menos um modelo."); return; }
    if (enabled && !acknowledge) { setError("Confirme o aviso de privacidade e custos antes de ativar o Gemini."); return; }
    if (enabled && !apiKey.trim() && !status?.keyUsable) { setError("Cole uma chave Gemini válida antes de ativar."); return; }
    setBusy("save");
    try {
      const result = await fetchJson<{ status: GeminiStatus; message: string }>("/api/ai/settings", {
        method: "PATCH", headers: adminHeaders,
        body: JSON.stringify({ enabled, models: activeModels, acknowledge, ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}) }),
      });
      setStatus(result.status); setApiKey(""); setShowKey(false); setAcknowledge(false); setTestedModel(null);
      setMessage(result.message);
    } catch (err) { setError(err instanceof Error ? err.message : "Não foi possível salvar a configuração."); }
    finally { setBusy(null); }
  }

  async function remove() {
    if (!window.confirm("Remover a chave Gemini salva neste painel? Os textos e propostas serão preservados.")) return;
    setError(""); setMessage(""); setBusy("remove");
    try {
      const result = await fetchJson<{ status: GeminiStatus; message: string }>("/api/ai/settings", { method: "DELETE", headers: adminHeaders });
      setStatus(result.status); setApiKey(""); setTestedModel(null); setMessage(result.message);
    } catch (err) { setError(err instanceof Error ? err.message : "Não foi possível remover a chave."); }
    finally { setBusy(null); }
  }

  return (
    <section id="inteligencia-artificial" className="mt-5 scroll-mt-5 overflow-hidden rounded-2xl border border-line/70 bg-[#08192b] shadow-[0_18px_50px_rgba(0,0,0,.16)]">
      <div className="relative overflow-hidden border-b border-line/60 bg-gradient-to-br from-[#0d2942] via-[#0a2038] to-[#081827] px-5 py-6 sm:px-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-14 h-52 w-52 rounded-full bg-signal/10 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-signal/35 bg-signal/10 text-signal"><Sparkles size={21} /></div>
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-signal">Inteligência artificial · Google</div>
              <h2 className="mt-1 font-display text-xl font-semibold text-white">Conecte o Gemini ao seu CRM</h2>
              <p className="mt-1.5 max-w-xl text-[12px] leading-relaxed text-silver/85">Uma configuração para propostas, ordens de serviço, contratos e catálogo. Escolha os modelos de contingência na ordem que preferir.</p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider ${status?.available ? "border-armed/35 bg-armed/10 text-armed" : "border-amber/35 bg-amber/10 text-amber"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${status?.available ? "bg-armed" : "bg-amber"}`} />
            {loading ? "Carregando" : status?.available ? "Gemini configurado" : "Aguardando configuração"}
          </span>
        </div>
      </div>

      <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_300px] sm:p-7">
        <div className="space-y-5">
          <div className="rounded-xl border border-line/60 bg-abyss2/45 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-signal">01 · Credencial de acesso</div>
                <h3 className="mt-1 font-display text-[15px] font-semibold text-white">Sua chave da API Gemini</h3>
              </div>
              <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 text-[11px] text-signal hover:underline">Obter chave <ExternalLink size={12} /></a>
            </div>
            <label className="mt-4 block">
              <span className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-steel"><KeyRound size={12} /> Chave Gemini</span>
              <span className="flex items-center gap-2">
                <input aria-label="Chave da API Gemini" type={showKey ? "text" : "password"} autoComplete="off" spellCheck={false} className="field min-w-0 flex-1 font-mono text-[12px]"
                  value={apiKey} onChange={(e) => { setApiKey(e.target.value); setTestedModel(null); setError(""); setMessage(""); }}
                  placeholder={status?.keyConfigured ? "Chave configurada · cole outra para substituir" : "Cole aqui sua chave do Google AI Studio"} />
                <button type="button" className="btn px-3" onClick={() => setShowKey((v) => !v)} aria-label={showKey ? "Ocultar chave" : "Mostrar chave"}>{showKey ? <EyeOff size={14} /> : <Eye size={14} />}</button>
              </span>
            </label>
            <div className="mt-2 flex items-start gap-2 text-[11px] leading-relaxed text-steel"><LockKeyhole size={13} className="mt-0.5 shrink-0 text-signal" /><span>A chave é enviada ao servidor e salva criptografada. Depois de salvar, não é exibida novamente. {status?.keySource === "environment" ? "Uma chave está disponível nas variáveis do servidor." : status?.keySource === "saved" ? "Uma chave já está salva neste ambiente." : ""}</span></div>
            {status?.storageIssue ? <p role="alert" className="mt-3 rounded-lg border border-alarm/30 bg-alarm/5 p-3 text-[11px] leading-relaxed text-alarm">{status.storageIssue}</p> : null}
            {status?.adminProtected ? <label className="mt-3 block"><span className="label-mono mb-1.5 block">Senha administrativa da configuração</span><input aria-label="Senha administrativa da IA" type="password" autoComplete="off" className="field" value={adminToken} onChange={(e) => setAdminToken(e.target.value)} placeholder="Necessária para testar, salvar ou remover" /></label> : null}
          </div>

          <div className="rounded-xl border border-line/60 bg-abyss2/45 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><div className="font-mono text-[10px] uppercase tracking-[0.16em] text-signal">02 · Prioridade e contingência</div><h3 className="mt-1 font-display text-[15px] font-semibold text-white">Modelos Gemini</h3><p className="mt-1 text-[11px] leading-relaxed text-steel">O primeiro selecionado é o principal. Se houver alta demanda, limite ou indisponibilidade, tentamos o próximo modelo ativo.</p></div>
              <span className="rounded-full border border-line/70 px-2.5 py-1 font-mono text-[10px] text-silver">{activeModels.length} ativo{activeModels.length === 1 ? "" : "s"}</span>
            </div>
            <div className="mt-3 space-y-2">
              {order.map((id, index) => {
                const model = GEMINI_MODELS.find((item) => item.id === id)!;
                const checked = selected.includes(id);
                const position = activeModels.indexOf(id) + 1;
                return <div key={id} className={`flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2.5 transition ${checked ? "border-signal/25 bg-signal/[0.04]" : "border-line/45 bg-navy/20 opacity-75"}`}>
                  <input type="checkbox" aria-label={`Usar ${model.name}`} className="h-4 w-4 accent-cyan-400" checked={checked} onChange={(e) => { setSelected((prev) => e.target.checked ? [...prev, id] : prev.filter((value) => value !== id)); setTestedModel(null); }} />
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-[10px] ${checked ? "border-signal/30 text-signal" : "border-line text-steel"}`}>{checked ? String(position).padStart(2, "0") : "—"}</span>
                  <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><b className="font-display text-[12.5px] font-semibold text-white">{model.name}</b><span className="rounded border border-line/70 px-1.5 py-0.5 text-[9px] text-silver">{model.badge}</span>{testedModel === id ? <span className="inline-flex items-center gap-1 text-[10px] text-armed"><Check size={11} /> Testado</span> : null}</span><span className="mt-0.5 block text-[11px] leading-relaxed text-steel">{model.description}</span></span>
                  <span className="flex items-center gap-1"><button type="button" className="btn px-2 py-1" aria-label={`Subir ${model.name}`} disabled={index === 0 || busy !== null} onClick={() => move(id, -1)}><ArrowUp size={12} /></button><button type="button" className="btn px-2 py-1" aria-label={`Descer ${model.name}`} disabled={index === order.length - 1 || busy !== null} onClick={() => move(id, 1)}><ArrowDown size={12} /></button><button type="button" className="btn px-2 py-1 text-[10.5px]" disabled={busy !== null} onClick={() => void test([id], id)}>{busy === id ? <LoaderCircle size={12} className="animate-spin" /> : "Testar"}</button></span>
                </div>;
              })}
            </div>
            <p className="mt-3 text-[10.5px] leading-relaxed text-steel">Cada teste individual faz uma requisição ao Google e pode consumir cota. A troca de modelo não garante disponibilidade quando o limite for do projeto inteiro.</p>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line/60 bg-abyss2/45 p-4">
            <input type="checkbox" aria-label="Ativar Gemini no CRM" className="mt-1 h-4 w-4 accent-cyan-400" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            <span><span className="block font-display text-[13px] font-semibold text-white">Usar Gemini nos recursos de IA</span><span className="mt-1 block text-[11px] leading-relaxed text-steel">Quando ativado e configurado, o Gemini é usado em propostas, reanálises, OS, contratos, termos e sugestões do catálogo.</span></span>
          </label>
          {enabled ? <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber/25 bg-amber/[0.04] p-4"><input type="checkbox" aria-label="Aceitar aviso de privacidade e custos" className="mt-1 h-4 w-4 accent-cyan-400" checked={acknowledge} onChange={(e) => setAcknowledge(e.target.checked)} /><span className="text-[11px] leading-relaxed text-silver">Estou ciente de que os textos solicitados serão enviados ao Google e que o uso gratuito está sujeito às cotas e condições do meu projeto.</span></label> : null}

          {error ? <div role="alert" className="rounded-lg border border-alarm/35 bg-alarm/5 p-3 text-[12px] leading-relaxed text-alarm">{error}</div> : null}
          {message ? <div role="status" className="flex gap-2 rounded-lg border border-armed/30 bg-armed/5 p-3 text-[12px] leading-relaxed text-silver"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-armed" />{message}</div> : null}
          <div className="flex flex-wrap items-center gap-2 border-t border-line/50 pt-4">
            <button type="button" className="btn" disabled={busy !== null || loading} onClick={() => void test()}>{busy === "test" ? <LoaderCircle size={14} className="animate-spin" /> : <RefreshCw size={14} />} {busy === "test" ? "Testando modelos…" : "Testar conexão"}</button>
            <button type="button" className="btn btn-primary" disabled={busy !== null || loading} onClick={() => void save()}>{busy === "save" ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />} {busy === "save" ? "Salvando…" : "Salvar configuração"}</button>
            {status?.keySource === "saved" ? <button type="button" className="btn ml-auto !border-alarm/35 !text-alarm" disabled={busy !== null} onClick={() => void remove()}><Trash2 size={14} /> Remover chave salva</button> : null}
          </div>
        </div>
        <aside className="space-y-3">
          <section className="rounded-xl border border-signal/20 bg-gradient-to-br from-[#0c2c3d] to-[#081a2b] p-4"><div className="flex items-center gap-2 text-signal"><Zap size={15} /><span className="font-mono text-[10px] uppercase tracking-wider">Como funciona</span></div><ol className="mt-3 space-y-3 text-[11.5px] leading-relaxed text-silver"><li><b className="text-signal">01</b> Crie sua chave no Google AI Studio.</li><li><b className="text-signal">02</b> Cole no campo e clique em testar.</li><li><b className="text-signal">03</b> Escolha a ordem e salve.</li></ol>{status?.lastTestAt ? <p className="mt-4 border-t border-line/50 pt-3 text-[10.5px] text-steel">Último teste da chave salva: {new Date(status.lastTestAt).toLocaleString("pt-BR")} · {label(status.lastTestModel ?? "")}</p> : null}</section>
          <section className="rounded-xl border border-amber/25 bg-amber/[0.04] p-4"><div className="flex items-center gap-2 text-amber"><ShieldAlert size={15} /><span className="font-display text-[13px] font-semibold">Cotas, custos e privacidade</span></div><p className="mt-2 text-[11px] leading-relaxed text-silver/85">O Google oferece uma camada gratuita sujeita a disponibilidade e limites por projeto. Se houver faturamento ativado, podem ocorrer cobranças. No plano gratuito, o Google pode usar conteúdo para melhorar seus produtos; evite enviar dados pessoais ou confidenciais sem uma política adequada.</p><div className="mt-3 flex flex-wrap gap-3 text-[11px]"><a className="text-signal hover:underline" href="https://ai.google.dev/gemini-api/docs/pricing" target="_blank" rel="noopener noreferrer">Preços e plano gratuito ↗</a><a className="text-signal hover:underline" href="https://ai.google.dev/gemini-api/docs/rate-limits" target="_blank" rel="noopener noreferrer">Consultar limites ↗</a></div></section>
          <section className="rounded-xl border border-line/55 bg-abyss2/45 p-4"><div className="font-mono text-[10px] uppercase tracking-wider text-signal">Proteção da chave</div><p className="mt-2 text-[11px] leading-relaxed text-steel">{status?.encryption === "dedicated" ? "Criptografia protegida por AI_ENCRYPTION_KEY no servidor." : "Por padrão, a criptografia usa a credencial DATABASE_URL. Recomenda-se configurar AI_ENCRYPTION_KEY estável no servidor; se DATABASE_URL mudar, pode ser necessário recadastrar a chave."}</p><p className="mt-2 text-[11px] leading-relaxed text-amber">Este painel ainda não possui login próprio. Proteja o acesso à aplicação antes de inserir credenciais ou dados de clientes.</p></section>
        </aside>
      </div>
    </section>
  );
}
