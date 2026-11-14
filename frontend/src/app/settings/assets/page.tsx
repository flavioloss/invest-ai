"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import getApiUrl from "../../../utils/api";

type Asset = {
  asset_id: number; asset_class: string; tick_code: string; asset_name: string | null;
  region: string | null; sector: string | null; category: string | null; company_size: string | null;
  currency: string | null; asset_manager: string | null; expense_ratio: number | null;
  current_price: number | null; yearly_rentability: number | null; dividend_yield: number | null;
  maturity_date: string | null;
};
type AssetForm = {
  asset_class: string; tick_code: string; asset_name: string; region: string; sector: string;
  category: string; company_size: string; asset_manager: string;
  expense_ratio: string; current_price: string; yearly_rentability: string;
  dividend_yield: string; maturity_date: string;
};
type DropdownOption = { value: string; label: string };
const emptyForm: AssetForm = {
  asset_class: "ETF", tick_code: "", asset_name: "", region: "", sector: "", category: "",
  company_size: "", asset_manager: "", expense_ratio: "", current_price: "",
  yearly_rentability: "", dividend_yield: "", maturity_date: "",
};
const fieldClass = "mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#091722] px-3.5 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-emerald-200/50 focus:ring-2 focus:ring-emerald-200/10";
const labelClass = "block text-xs font-medium text-slate-300";
const asNumber = (value: string) => value === "" ? null : Number(value);
const assetClasses = [
  ["Renda fixa", "Renda fixa"], ["BDR", "BDR"], ["ETF", "ETF"],
  ["FII", "Fundos imobiliários (FII)"], ["Stock", "Ações"], ["Cripto", "Criptoativos"],
  ["Government bond", "Títulos públicos (US$)"], ["Corporate bond", "Títulos corporativos (US$)"],
] as const;
const classLabel = (value: string) => assetClasses.find(([key]) => key === value)?.[1] || value;
const USD_ASSET_CLASSES = new Set(["ETF", "Stock", "Cripto", "Government bond", "Corporate bond"]);
const currencyForClass = (assetClass: string) => USD_ASSET_CLASSES.has(assetClass) ? "USD" : "BRL";
const companySizes: DropdownOption[] = [
  { value: "", label: "Não se aplica" },
  { value: "Large Cap", label: "Grande capitalização" },
  { value: "Mid Cap", label: "Média capitalização" },
  { value: "Small Cap", label: "Pequena capitalização" },
  { value: "Micro Cap", label: "Micro capitalização" },
];
function FormDropdown({ label, value, options, onChange }: {
  label: string; value: string; options: DropdownOption[]; onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); triggerRef.current?.focus(); }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const selectedLabel = options.find((option) => option.value === value)?.label || options[0]?.label;

  return (
    <div className={labelClass} ref={rootRef}>
      <span>{label}</span>
      <div className="relative mt-2">
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={label}
          onClick={() => setOpen((current) => !current)}
          onKeyDown={(event) => { if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); } }}
          className={`${fieldClass} mt-0 flex items-center justify-between gap-3 text-left`}
          style={{ fontFamily: "inherit" }}
        >
          <span className="truncate">{selectedLabel}</span>
          <svg className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
        {open && <div role="listbox" aria-label={label} className="absolute inset-x-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-xl border border-white/10 bg-[#091722] p-1 shadow-2xl">
          {options.map((option) => <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={value === option.value}
            onClick={() => { onChange(option.value); setOpen(false); triggerRef.current?.focus(); }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") { event.preventDefault(); (event.currentTarget.nextElementSibling as HTMLButtonElement | null)?.focus(); }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                const previousOption = event.currentTarget.previousElementSibling as HTMLButtonElement | null;
                if (previousOption) previousOption.focus();
                else triggerRef.current?.focus();
              }
              if (event.key === "Escape") { setOpen(false); triggerRef.current?.focus(); }
            }}
            className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-white/[0.08] ${value === option.value ? "bg-white/[0.07] text-white" : "text-slate-300"}`}
            style={{ fontFamily: "inherit" }}
          >{option.label}</button>)}
        </div>}
      </div>
    </div>
  );
}

function ErrorToast({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, 4500);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);

  return <div role="alert" aria-live="assertive" className="fixed bottom-5 right-5 z-[100] w-[min(440px,calc(100vw-2.5rem))] overflow-hidden rounded-xl border border-rose-300/20 bg-[#171b25]/95 p-4 pb-5 text-rose-100 shadow-2xl backdrop-blur-md">
    <div className="flex items-start justify-between gap-4"><div className="flex items-start gap-2.5"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-rose-200/50 text-[11px] font-bold">!</span><span className="text-sm leading-5">{message}</span></div><button type="button" onClick={onDismiss} aria-label="Fechar mensagem" className="-mr-1 -mt-1 rounded-md px-1.5 text-lg leading-6 text-rose-100/60 transition hover:bg-white/10 hover:text-white">×</button></div>
    <div className="absolute bottom-0 left-0 h-1 w-full bg-rose-950"><div className="h-full animate-shrink bg-rose-400" style={{ "--shrink-duration": "4500ms" } as React.CSSProperties}/></div>
  </div>;
}

export default function AdminAssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [form, setForm] = useState<AssetForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const dismissError = useCallback(() => setError(""), []);

  const loadAssets = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) { window.location.href = "/login"; return; }
    try {
      const response = await fetch(`${getApiUrl()}/admin/assets`, { headers: { Authorization: `Bearer ${token}` } });
      if (response.status === 401) { localStorage.removeItem("token"); window.location.href = "/login"; return; }
      if (response.status === 403) throw new Error("Esta página está disponível apenas para administradores.");
      if (!response.ok) throw new Error("Não foi possível carregar os ativos.");
      setAssets(await response.json()); setError("");
    } catch (err) { setError(err instanceof Error ? err.message : "Não foi possível carregar os ativos."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadAssets(); }, [loadAssets]);

  const setField = <K extends keyof AssetForm>(key: K, value: AssetForm[K]) => setForm((current) => ({ ...current, [key]: value }));

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setNotice(""); setSaving(true);
    const numberValues = {
      expense_ratio: asNumber(form.expense_ratio), current_price: asNumber(form.current_price),
      yearly_rentability: asNumber(form.yearly_rentability), dividend_yield: asNumber(form.dividend_yield),
    };
    const payload = {
      asset_class: form.asset_class, tick_code: form.tick_code.trim().toUpperCase(),
      asset_name: form.asset_name.trim(), region: form.region.trim() || null,
      sector: form.sector.trim() || null, category: form.category.trim() || null,
      company_size: form.company_size || null, currency: currencyForClass(form.asset_class),
      asset_manager: form.asset_manager.trim() || null, ...numberValues,
      maturity_date: form.maturity_date || null,
    };
    try {
      const response = await fetch(`${getApiUrl()}/admin/assets`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` },
        body: JSON.stringify(payload),
      });
      if (response.status === 401) { localStorage.removeItem("token"); window.location.href = "/login"; return; }
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof data?.detail === "string" ? data.detail : "Confira os campos e limites informados.");
      setAssets((current) => [...current, data].sort((a, b) => a.asset_class.localeCompare(b.asset_class) || a.tick_code.localeCompare(b.tick_code)));
      setForm(emptyForm); setNotice(`Ativo ${data.tick_code} cadastrado com sucesso.`);
    } catch (err) { setError(err instanceof Error ? err.message : "Não foi possível salvar o ativo."); }
    finally { setSaving(false); }
  };

  const removeAsset = async (asset: Asset) => {
    setDeletingId(asset.asset_id); setError(""); setNotice("");
    try {
      const response = await fetch(`${getApiUrl()}/admin/assets/${asset.asset_id}`, {
        method: "DELETE", headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      if (response.status === 401) { localStorage.removeItem("token"); window.location.href = "/login"; return; }
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.detail || "Não foi possível remover o ativo.");
      setAssets((current) => current.filter((item) => item.asset_id !== asset.asset_id));
      setConfirmId(null); setNotice(`Ativo ${asset.tick_code} removido.`);
    } catch (err) { setError(err instanceof Error ? err.message : "Não foi possível remover o ativo."); setConfirmId(null); }
    finally { setDeletingId(null); }
  };

  return (
    <main className="min-h-screen bg-[#07131f] px-5 py-6 text-[#edf4f1] sm:px-8 sm:py-8">
      <header className="mx-auto flex max-w-6xl items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-3"><Image src="/investai_icon.png" alt="" width={36} height={36} className="rounded-xl"/><span className="text-[17px] font-semibold tracking-[-0.04em]">invest<span className="text-emerald-300">ai</span></span></Link>
        <Link href="/settings" className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-300 transition hover:bg-white/[0.05] hover:text-white">← Configurações</Link>
      </header>

      <div className="mx-auto max-w-6xl pb-16 pt-12 sm:pt-20">
        <div className="text-[10px] font-medium tracking-[.2em] text-sky-200">ÁREA ADMINISTRATIVA</div>
        <h1 className="mt-3 text-4xl font-medium tracking-[-.06em] text-white sm:text-5xl">Gerenciar ativos</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-400">Cadastre ativos para disponibilizá-los na plataforma ou remova ativos que não devem mais aparecer.</p>

        {notice && <p role="status" className="mt-6 rounded-xl border border-emerald-300/15 bg-emerald-300/[0.06] px-4 py-3 text-sm text-emerald-200">{notice}</p>}

        <section className="mt-8 overflow-hidden rounded-[24px] border border-white/[0.09] bg-[#101f2b]/80">
          <div className="border-b border-white/[0.07] px-5 py-5 sm:px-7"><div className="text-[10px] font-medium tracking-[.16em] text-emerald-200">NOVO CADASTRO</div><h2 className="mt-2 text-lg font-medium text-white">Adicionar ativo</h2><p className="mt-1 text-xs text-slate-500">Classe, código e nome são obrigatórios. Os demais campos podem ficar em branco quando não se aplicarem.</p></div>
          <form onSubmit={handleCreate} className="p-5 sm:p-7">
            <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              <FormDropdown label="Classe do ativo" value={form.asset_class} options={assetClasses.map(([value, label]) => ({ value, label }))} onChange={(value) => setField("asset_class", value)} />
              <label className={labelClass}>Código de negociação <input required maxLength={10} value={form.tick_code} onChange={(e) => setField("tick_code", e.target.value.toUpperCase())} className={fieldClass} placeholder="Ex.: IVV" /></label>
              <label className={labelClass}>Nome do ativo <input required value={form.asset_name} onChange={(e) => setField("asset_name", e.target.value)} className={fieldClass} placeholder="Nome completo" /></label>
              <label className={labelClass}>Região <input maxLength={50} value={form.region} onChange={(e) => setField("region", e.target.value)} className={fieldClass} placeholder="Ex.: Brasil, EUA, Global" /></label>
              <label className={labelClass}>Setor <input maxLength={50} value={form.sector} onChange={(e) => setField("sector", e.target.value)} className={fieldClass} placeholder="Ex.: Tecnologia" /></label>
              <label className={labelClass}>Categoria <input maxLength={50} value={form.category} onChange={(e) => setField("category", e.target.value)} className={fieldClass} placeholder="Ex.: Tijolo, Papel" /></label>
              <FormDropdown label="Porte da empresa" value={form.company_size} options={companySizes} onChange={(value) => setField("company_size", value)} />
              <label className={labelClass}>Moeda <input value={currencyForClass(form.asset_class)} readOnly className={`${fieldClass} cursor-not-allowed opacity-75`} /></label>
              <label className={labelClass}>Gestora <input maxLength={100} value={form.asset_manager} onChange={(e) => setField("asset_manager", e.target.value)} className={fieldClass} placeholder="Nome da gestora" /></label>
              <label className={labelClass}>Taxa de administração <input type="number" min="0" step="0.0001" value={form.expense_ratio} onChange={(e) => setField("expense_ratio", e.target.value)} className={fieldClass} placeholder="Ex.: 0,0003" /></label>
              <label className={labelClass}>Preço atual <input type="number" min="0" step="0.01" value={form.current_price} onChange={(e) => setField("current_price", e.target.value)} className={fieldClass} placeholder="Ex.: 125,50" /></label>
              <label className={labelClass}>Rentabilidade anual (%) <input type="number" step="0.01" value={form.yearly_rentability} onChange={(e) => setField("yearly_rentability", e.target.value)} className={fieldClass} placeholder="Opcional" /></label>
              <label className={labelClass}>Rendimento de dividendos (%) <input type="number" step="0.01" value={form.dividend_yield} onChange={(e) => setField("dividend_yield", e.target.value)} className={fieldClass} placeholder="Opcional" /></label>
              <label className={labelClass}>Data de vencimento <input type="date" value={form.maturity_date} onChange={(e) => setField("maturity_date", e.target.value)} className={fieldClass} /></label>
            </div>
            <div className="mt-6 flex flex-col gap-3 border-t border-white/[0.07] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] leading-5 text-slate-500">Código único dentro da classe do ativo. Taxa de administração em formato decimal, por exemplo 0,0003.</p>
              <button type="submit" disabled={saving} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-emerald-300 px-6 text-sm font-semibold text-[#092019] transition hover:-translate-y-0.5 hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Salvando…" : "Salvar ativo"}<span aria-hidden="true">→</span></button>
            </div>
          </form>
        </section>

        <section className="mt-8 overflow-hidden rounded-[24px] border border-white/[0.09] bg-[#101f2b]/80">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4 sm:px-7"><div><h2 className="text-sm font-medium text-white">Ativos cadastrados</h2><p className="mt-1 text-xs text-slate-500">{loading ? "Carregando…" : `${assets.length} ativos`}</p></div><button type="button" onClick={() => void loadAssets()} className="rounded-full border border-white/10 px-3.5 py-2 text-xs text-slate-300 transition hover:bg-white/[0.05] hover:text-white">Atualizar lista</button></div>
          {loading ? <div className="p-7 text-sm text-slate-500">Carregando ativos…</div> : assets.length === 0 ? <div className="p-7 text-sm text-slate-500">Nenhum ativo encontrado.</div> : <ul className="divide-y divide-white/[0.06]">
            {assets.map((asset) => <li key={asset.asset_id} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7">
              <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-semibold text-white">{asset.tick_code}</span><span className="rounded-full border border-sky-200/10 bg-sky-200/[0.05] px-2.5 py-1 text-[9px] uppercase tracking-[.12em] text-sky-200">{classLabel(asset.asset_class)}</span></div><p className="mt-1 truncate text-xs text-slate-300">{asset.asset_name || "Sem nome"}</p><p className="mt-1 text-[10px] text-slate-600">{[asset.region, asset.currency, asset.asset_manager].filter(Boolean).join(" · ") || "Sem detalhes adicionais"}</p></div>
              <div className="flex shrink-0 items-center gap-2">{confirmId === asset.asset_id ? <><span className="mr-1 text-[11px] text-rose-200">Remover {asset.tick_code}?</span><button type="button" disabled={deletingId === asset.asset_id} onClick={() => void removeAsset(asset)} className="rounded-full bg-rose-400 px-3.5 py-2 text-xs font-semibold text-[#240e11] transition hover:bg-rose-300 disabled:opacity-50">{deletingId === asset.asset_id ? "Removendo…" : "Confirmar"}</button><button type="button" onClick={() => setConfirmId(null)} className="rounded-full border border-white/10 px-3.5 py-2 text-xs text-slate-300 hover:bg-white/[0.05]">Cancelar</button></> : <button type="button" onClick={() => setConfirmId(asset.asset_id)} className="rounded-full border border-rose-200/15 px-4 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-200/[0.07]">Remover</button>}</div>
            </li>)}
          </ul>}
        </section>
        <p className="mt-4 max-w-4xl text-[11px] leading-5 text-slate-600">Um ativo que já esteja vinculado a uma carteira não pode ser removido. Para não quebrar as carteiras existentes, essa regra é aplicada pelo banco de dados.</p>
      </div>
      {error && <ErrorToast key={error} message={error} onDismiss={dismissError} />}
    </main>
  );
}
