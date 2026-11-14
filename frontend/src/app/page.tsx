"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const mixes = {
  Crescimento: [48, 27, 15, 10],
  Equilíbrio: [35, 30, 20, 15],
  Renda: [22, 25, 38, 15],
} as const;

type MixName = keyof typeof mixes;

function Arrow({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function Sparkle() {
  return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 2 1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9L12 2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" fill="currentColor"/></svg>;
}

export default function HomePage() {
  const [mixName, setMixName] = useState<MixName>("Equilíbrio");
  const mix = mixes[mixName];

  return (
    <main className="min-h-screen overflow-hidden bg-[#07131f] text-[#edf4f1] selection:bg-emerald-300 selection:text-[#07131f]">
      <div className="pointer-events-none fixed inset-0 opacity-50" aria-hidden="true">
        <div className="absolute -top-64 left-[52%] h-[640px] w-[640px] -translate-x-1/2 rounded-full bg-emerald-500/[0.08] blur-[120px]" />
        <div className="absolute right-[-220px] top-[42%] h-[500px] w-[500px] rounded-full bg-cyan-500/[0.06] blur-[120px]" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-[1320px] items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <Link href="/" className="flex items-center gap-3" aria-label="InvestAI, início">
          <Image src="/investai_icon.png" alt="" width={38} height={38} className="rounded-xl" priority />
          <span className="text-[17px] font-semibold tracking-[-0.04em]">invest<span className="text-emerald-300">ai</span></span>
        </Link>
        <nav className="hidden items-center gap-8 text-[13px] text-slate-400 md:flex" aria-label="Navegação principal">
          <a href="#plataforma" className="transition hover:text-white">Plataforma</a>
          <a href="#como-funciona" className="transition hover:text-white">Como funciona</a>
          <Link href="/settings" className="transition hover:text-white">Configurações</Link>
        </nav>
        <Link href="/login" className="group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[13px] font-medium text-white transition hover:border-emerald-300/40 hover:bg-white/[0.08]">
          Entrar <Arrow className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </Link>
      </header>

      <section className="relative mx-auto grid max-w-[1320px] items-center gap-12 px-5 pb-20 pt-10 sm:px-8 sm:pt-16 lg:grid-cols-[1.02fr_.98fr] lg:gap-14 lg:px-12 lg:pb-28 lg:pt-20">
        <div className="relative z-10 max-w-[620px]">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-emerald-200/15 bg-emerald-200/[0.06] px-3 py-1.5 text-[11px] font-medium tracking-[0.1em] text-emerald-200/90">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_#6ee7b7]" /> INVESTIMENTO COM MAIS CLAREZA
          </div>
          <h1 className="max-w-[650px] text-[clamp(3.2rem,7.2vw,6.6rem)] font-medium leading-[.96] tracking-[-.075em] text-[#f3f6f2]">
            Decisões melhores. <span className="font-serif italic font-normal text-emerald-300">Futuro</span> mais seu.
          </h1>
          <p className="mt-7 max-w-[490px] text-base leading-7 text-slate-400 sm:text-[17px] sm:leading-8">
            Uma forma mais simples de entender seus investimentos, ajustar sua estratégia e seguir em frente com confiança.
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link href="/chat" className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-emerald-300 px-6 text-sm font-semibold text-[#092019] shadow-[0_10px_40px_rgba(110,231,183,.13)] transition duration-300 hover:-translate-y-0.5 hover:bg-emerald-200 hover:shadow-[0_14px_50px_rgba(110,231,183,.22)]">
              Converse com a InvestAI <Arrow className="h-[18px] w-[18px] transition group-hover:translate-x-1" />
            </Link>
            <Link href="/allocations" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium text-slate-300 transition hover:bg-white/[0.05] hover:text-white">
              Atualizar alocação <span aria-hidden="true" className="text-base">↗</span>
            </Link>
          </div>
          <div className="mt-12 flex items-center gap-3 text-xs text-slate-500">
            <div className="flex -space-x-2" aria-hidden="true">
              <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#07131f] bg-[#284c48] text-[10px] text-emerald-100">IA</span>
              <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#07131f] bg-[#33455a] text-[10px] text-sky-100">↗</span>
              <span className="grid h-8 w-8 place-items-center rounded-full border-2 border-[#07131f] bg-[#574935] text-[10px] text-amber-100">◎</span>
            </div>
            <span>Seu espaço para investir com intenção.</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[560px] lg:ml-auto">
          <div className="absolute -inset-8 rounded-[40px] bg-emerald-300/[0.055] blur-3xl" />
          <div className="relative rotate-[1deg] rounded-[26px] border border-white/[0.11] bg-[#101f2b]/90 p-4 shadow-[0_35px_100px_rgba(0,0,0,.42)] backdrop-blur-xl transition duration-500 hover:rotate-0 sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300"/> VISÃO DA SUA ESTRATÉGIA</div>
                <div className="mt-3 text-[21px] font-medium tracking-tight text-white">Seu patrimônio, em perspectiva</div>
              </div>
              <div className="grid h-10 w-10 place-items-center rounded-full border border-white/[0.08] bg-white/[0.035] text-emerald-200"><Sparkle /></div>
            </div>
            <div className="mt-5 rounded-2xl border border-white/[0.07] bg-[#0a1722] p-4 sm:p-5">
              <div className="flex items-end justify-between gap-3">
                <div><div className="text-[11px] text-slate-500">Explore uma composição</div><div className="mt-1 text-sm font-medium text-slate-100">Perfil de {mixName.toLowerCase()}</div></div>
                <div className="flex rounded-full border border-white/[0.07] bg-white/[0.025] p-1" role="group" aria-label="Escolha o perfil de exemplo">
                  {(Object.keys(mixes) as MixName[]).map((name) => <button key={name} onClick={() => setMixName(name)} className={`rounded-full px-2.5 py-1.5 text-[10px] transition sm:px-3 ${mixName === name ? "bg-emerald-300 text-[#092019]" : "text-slate-400 hover:text-white"}`} aria-pressed={mixName === name}>{name}</button>)}
                </div>
              </div>
              <div className="mt-6 flex items-center gap-6 sm:gap-8">
                <div role="img" className="relative h-[142px] w-[142px] shrink-0 sm:h-[166px] sm:w-[166px]" aria-label={`Composição ilustrativa: ${mix.join(", ")} por cento`}>
                  <div className="absolute inset-0 rounded-full transition-all duration-500" style={{ background: `conic-gradient(#6ee7b7 0 ${mix[0]}%, #54b8b1 ${mix[0]}% ${mix[0]+mix[1]}%, #7395ac ${mix[0]+mix[1]}% ${mix[0]+mix[1]+mix[2]}%, #334653 ${mix[0]+mix[1]+mix[2]}% 100%)` }} />
                  <div className="absolute inset-[12px] grid place-items-center rounded-full bg-[#0a1722] text-center"><div><div className="text-[10px] tracking-[.12em] text-slate-500">PERFIL</div><div className="mt-1 text-sm font-medium text-white">{mixName}</div></div></div>
                </div>
                <div className="min-w-0 flex-1 space-y-3.5">
                  {[{ name: "Renda variável", value: mix[0], color: "bg-emerald-300" }, { name: "Renda fixa", value: mix[1], color: "bg-[#54b8b1]" }, { name: "Fundos", value: mix[2], color: "bg-[#7395ac]" }, { name: "Exterior", value: mix[3], color: "bg-[#334653]" }].map((item) => <div key={item.name}><div className="mb-1.5 flex justify-between gap-2 text-[11px]"><span className="truncate text-slate-400">{item.name}</span><span className="text-slate-200">{item.value}%</span></div><div className="h-1 rounded-full bg-white/[0.07]"><div className={`h-full rounded-full ${item.color} transition-all duration-500`} style={{ width: `${item.value}%` }}/></div></div>)}
                </div>
              </div>
              <p className="mt-5 border-t border-white/[0.07] pt-3 text-[10px] leading-4 text-slate-500">Composição ilustrativa para explorar a interface. Não representa recomendação de investimento.</p>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3.5">
              <div className="flex items-center gap-3"><div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-300/10 text-emerald-200"><Sparkle /></div><div><div className="text-xs font-medium text-slate-100">Uma ideia, uma conversa</div><div className="mt-0.5 text-[10px] text-slate-500">Explore cenários com seu assistente</div></div></div>
              <Link href="/chat" aria-label="Abrir chat" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 text-slate-300 transition hover:border-emerald-200/40 hover:text-emerald-200"><Arrow className="h-4 w-4"/></Link>
            </div>
          </div>
          <div className="absolute -bottom-5 -left-3 hidden items-center gap-2 rounded-full border border-white/10 bg-[#12242d] px-4 py-3 text-[11px] text-slate-300 shadow-xl sm:flex"><span className="text-emerald-300">✳</span> Clareza para cada próximo passo</div>
        </div>
      </section>

      <section id="plataforma" className="relative border-y border-white/[0.07] bg-white/[0.018]">
        <div className="mx-auto grid max-w-[1320px] gap-8 px-5 py-8 sm:px-8 md:grid-cols-3 md:gap-0 lg:px-12">
          <Link href="/chat" className="group flex gap-4 rounded-2xl p-4 transition hover:bg-white/[0.035] md:rounded-none md:border-r md:border-white/[0.08] md:px-6 md:first:pl-0">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-emerald-200/10 bg-emerald-200/[0.06] text-emerald-200"><Sparkle /></span><span><span className="block text-sm font-medium text-white">Converse com a IA</span><span className="mt-1 block text-xs leading-5 text-slate-500">Tire dúvidas e descubra novas perspectivas.</span><span className="mt-3 inline-flex items-center gap-1 text-xs text-emerald-200">Abrir chat <Arrow className="h-3.5 w-3.5 transition group-hover:translate-x-1"/></span></span>
          </Link>
          <Link href="/allocations" className="group flex gap-4 rounded-2xl p-4 transition hover:bg-white/[0.035] md:rounded-none md:border-r md:border-white/[0.08] md:px-6">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-sky-200/10 bg-sky-200/[0.06] text-sky-200"><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 18V6m0 12h16M7 14l4-4 3 2 5-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M16 6h3v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></span><span><span className="block text-sm font-medium text-white">Ajuste sua alocação</span><span className="mt-1 block text-xs leading-5 text-slate-500">Organize sua carteira de acordo com seus objetivos.</span><span className="mt-3 inline-flex items-center gap-1 text-xs text-sky-200">Ver alocações <Arrow className="h-3.5 w-3.5 transition group-hover:translate-x-1"/></span></span>
          </Link>
          <Link href="/settings" className="group flex gap-4 rounded-2xl p-4 transition hover:bg-white/[0.035] md:rounded-none md:px-6 md:last:pr-0">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-amber-100/10 bg-amber-100/[0.05] text-amber-100"><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" stroke="currentColor" strokeWidth="1.5"/><path d="m19.4 15 .1.1a1.7 1.7 0 1 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 1 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 1 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V4a1.7 1.7 0 1 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 1 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2.9Z" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/></svg></span><span><span className="block text-sm font-medium text-white">Do seu jeito</span><span className="mt-1 block text-xs leading-5 text-slate-500">Personalize suas preferências e a experiência.</span><span className="mt-3 inline-flex items-center gap-1 text-xs text-amber-100">Configurar <Arrow className="h-3.5 w-3.5 transition group-hover:translate-x-1"/></span></span>
          </Link>
        </div>
      </section>

      <section id="como-funciona" className="relative mx-auto flex max-w-[1320px] flex-col gap-8 px-5 py-16 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:px-12 lg:py-20">
        <div><div className="text-[10px] font-medium tracking-[.2em] text-emerald-200">SUA JORNADA, NO SEU RITMO</div><h2 className="mt-4 max-w-[570px] text-3xl font-medium leading-tight tracking-[-.05em] text-white sm:text-4xl">Da pergunta ao próximo passo, com mais intenção.</h2></div>
        <p className="max-w-[390px] text-sm leading-6 text-slate-400">Entenda o que você tem, explore caminhos possíveis e mantenha sua estratégia alinhada ao que importa para você.</p>
        <div className="pointer-events-none absolute -right-4 top-8 hidden text-[120px] font-serif italic leading-none text-white/[0.025] lg:block">invest</div>
      </section>
      <footer className="relative mx-auto flex max-w-[1320px] flex-col gap-3 border-t border-white/[0.07] px-5 py-6 text-[11px] text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
        <Link href="/" className="flex items-center gap-2"><Image src="/investai_icon.png" alt="" width={23} height={23} className="rounded-md opacity-80"/> <span>invest<span className="text-emerald-300/70">ai</span></span></Link><span>Informação clara para escolhas mais conscientes.</span><Link href="/settings" className="transition hover:text-slate-300">Suas preferências <span aria-hidden="true">↗</span></Link>
      </footer>
    </main>
  );
}
