"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import getApiUrl from "../../utils/api";

type Asset = { asset_id: number; asset_class: string; tick_code: string; asset_name: string | null; investment_value: number };
const USD_ASSET_CLASSES = new Set(["ETF", "Stock", "Cripto", "Government bond", "Corporate bond"]);
const currencyForClass = (assetClass: string) => USD_ASSET_CLASSES.has(assetClass) ? "USD" : "BRL";
const money = (value: number, currency: string) => new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(value || 0);

export default function InvestmentsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [values, setValues] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const load = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) { window.location.href = "/login"; return; }
      const response = await fetch(`${getApiUrl()}/investments`, { headers: { Authorization: `Bearer ${token}` } });
      if (response.status === 401) { window.location.href = "/login"; return; }
      if (!response.ok) throw new Error();
      const data = await response.json();
      setAssets(data.assets);
      setValues(Object.fromEntries(data.assets.map((asset: Asset) => [asset.asset_id, String(asset.investment_value)])));
      setDirty(false);
    } catch { setNotice("Não foi possível carregar os investimentos. Tente novamente."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    const invalid = Object.values(values).some((value) => value.trim() === "" || !Number.isFinite(Number(value)) || Number(value) < 0);
    if (invalid) { setNotice("Informe valores válidos, iguais ou maiores que zero."); return; }
    setSaving(true); setNotice("");
    try {
      const response = await fetch(`${getApiUrl()}/investments`, { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("token")}` }, body: JSON.stringify({ investments: assets.map((asset) => ({ asset_id: asset.asset_id, investment_value: Number(values[asset.asset_id]) })) }) });
      if (response.status === 401) { window.location.href = "/login"; return; }
      if (!response.ok) { const data = await response.json().catch(() => null); throw new Error(typeof data?.detail === "string" ? data.detail : "Não foi possível salvar os investimentos."); }
      setNotice("Investimentos salvos com sucesso."); await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Não foi possível salvar os investimentos."); }
    finally { setSaving(false); }
  };

  const groups = assets.reduce<Record<string, Asset[]>>((all, asset) => ((all[asset.asset_class] ||= []).push(asset), all), {});
  return <main className="min-h-screen bg-gradient-to-tr from-brand-dark via-slate-900 to-slate-950 p-4 text-slate-100 md:p-8">
    <div className="mx-auto w-full max-w-5xl">
      <header className="mb-8 flex items-center justify-between"><div className="flex items-center gap-3"><Image src="/investai_icon.png" alt="" width={36} height={36}/><h1 className="text-2xl font-bold text-white">Investimentos</h1></div><Link href="/dashboard" className="rounded-xl border border-slate-700/60 bg-slate-800/80 px-4 py-2 text-sm font-semibold text-slate-300">← Voltar ao Painel</Link></header>
      <p className="mb-6 text-sm text-slate-400">Atualize o valor investido em cada ativo. O total de cada classe é calculado automaticamente.</p>
      {loading ? <p className="py-12 text-center text-slate-400">Carregando investimentos...</p> : assets.length === 0 ? <p className="rounded-2xl border border-slate-800 p-6 text-slate-400">Nenhum investimento cadastrado para este usuário.</p> : Object.entries(groups).map(([assetClass, items]) => {
        const rows = items || []; const total = rows.reduce((sum, asset) => sum + (Number(values[asset.asset_id]) || 0), 0);
        const currencyCode = currencyForClass(assetClass);
        const currency = currencyCode === "USD" ? "US$" : "R$";
        const isCollapsed = collapsed[assetClass] ?? false;
        return <section key={assetClass} className="mb-6 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
          <button type="button" onClick={() => setCollapsed((old) => ({ ...old, [assetClass]: !isCollapsed }))} aria-expanded={!isCollapsed} className="flex w-full items-center justify-between bg-slate-950/40 px-6 py-4 text-left hover:bg-slate-800/40">
            <span className="font-bold text-white">{assetClass} <span className="ml-2 text-xs font-normal text-slate-500">({rows.length} ativos)</span></span>
            <span className="flex items-center gap-3"><span className="text-sm font-semibold text-emerald-300">Total: {money(total, currencyCode)}</span><svg className={`h-4 w-4 text-slate-400 transition-transform ${isCollapsed ? "" : "rotate-180"}`} viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="m6 9 6 6 6-6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
          </button>
          {!isCollapsed && <><div className="hidden grid-cols-[1fr_2fr_1fr] gap-4 px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 md:grid"><span>Ativo</span><span>Nome</span><span className="text-right">Valor investido</span></div>
          {rows.map((asset) => <div key={asset.asset_id} className="grid grid-cols-1 items-center gap-3 border-t border-slate-800/50 px-6 py-4 md:grid-cols-[1fr_2fr_1fr]"><span className="font-mono font-bold text-brand-accent">{asset.tick_code}</span><span className="truncate text-sm text-slate-400">{asset.asset_name || "—"}</span><div className="flex items-center justify-end gap-2"><span className="text-sm font-semibold text-slate-300">{currency}</span><div className="relative"><input aria-label={`Valor investido em ${asset.tick_code}`} type="number" min="0" step="0.01" value={values[asset.asset_id] ?? ""} onChange={(event) => { setValues((old) => ({ ...old, [asset.asset_id]: event.target.value })); setDirty(true); }} className="allocation-input w-40 px-3 pr-10 py-2 bg-slate-800 border border-slate-600 rounded-xl text-white text-sm font-semibold font-mono text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all"/><span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 text-xs font-semibold">,00</span></div></div></div>)}</>}
        </section>;
      })}
      {notice && <p role="status" className="mb-4 text-right text-sm text-amber-200">{notice}</p>}
      <div className="flex justify-end"><button type="button" onClick={() => void save()} disabled={!dirty || saving || loading || assets.length === 0} className="rounded-xl bg-brand-accent px-8 py-3.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Salvando..." : "Salvar mudanças"}</button></div>
    </div>
  </main>;
}
