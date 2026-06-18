
"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import getApiUrl from "../../utils/api";

export default function RegisterPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  
  // New investment profile states
  const [investorProfile, setInvestorProfile] = useState("Conservative");
  const [investmentGoals, setInvestmentGoals] = useState("Retirement savings");
  const [timeHorizon, setTimeHorizon] = useState("Long-term");
  const [riskTolerance, setRiskTolerance] = useState("Low");
  const [investmentExperience, setInvestmentExperience] = useState("Beginner");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${getApiUrl()}/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
          full_name: fullName,
          phone,
          investor_profile: investorProfile,
          investment_goals: investmentGoals,
          time_horizon: timeHorizon,
          risk_tolerance: riskTolerance,
          investment_experience: investmentExperience
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.detail || "Falha no cadastro");
      }

      setSuccess("Cadastro realizado com sucesso! Redirecionando para login...");
      setTimeout(() => {
        window.location.href = "/login";
      }, 2000);
    } catch (error: any) {
      setError(error.message);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-tr from-brand-dark via-slate-900 to-slate-950 text-slate-100 p-4 md:p-8">
      <div className="flex justify-center mb-6 transform hover:scale-105 transition-transform duration-300">
        <Image
          src="/investai_logo.png"
          alt="InvestAI Logo"
          width={150}
          height={150}
          priority
        />
      </div>
      <div className="w-full max-w-4xl p-8 space-y-6 bg-slate-900/60 backdrop-blur-md border border-slate-800/80 rounded-2xl shadow-2xl">
        <h1 className="text-2xl font-bold text-center text-white tracking-tight">
          Cadastrar-se no InvestAI
        </h1>
        <form className="space-y-6" onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Coluna 1: Informações Pessoais / Acesso */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-sky-400 uppercase tracking-wider pb-1.5 border-b border-slate-800">
                Dados de Acesso e Contato
              </h2>
              <div>
                <label
                  htmlFor="fullName"
                  className="block text-sm font-medium text-slate-300"
                >
                  Nome Completo
                </label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Seu nome completo"
                  className="block w-full px-4 py-3 mt-1.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all sm:text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-slate-300"
                >
                  E-mail
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="block w-full px-4 py-3 mt-1.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all sm:text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-300"
                >
                  Senha
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="block w-full px-4 py-3 mt-1.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all sm:text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="phone"
                  className="block text-sm font-medium text-slate-300"
                >
                  Telefone
                </label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(00) 00000-0000"
                  className="block w-full px-4 py-3 mt-1.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all sm:text-sm"
                />
              </div>
            </div>

            {/* Coluna 2: Perfil Financeiro */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-sky-400 uppercase tracking-wider pb-1.5 border-b border-slate-800">
                Perfil de Investimento
              </h2>
              <div>
                <label
                  htmlFor="investorProfile"
                  className="block text-sm font-medium text-slate-300"
                >
                  Perfil de Investidor
                </label>
                <select
                  id="investorProfile"
                  value={investorProfile}
                  onChange={(e) => setInvestorProfile(e.target.value)}
                  className="block w-full px-4 py-3 mt-1.5 bg-slate-950 text-white border border-slate-700/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all sm:text-sm"
                >
                  <option value="Conservative">Conservador</option>
                  <option value="Moderate">Moderado</option>
                  <option value="Aggressive">Arrojado</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="investmentGoals"
                  className="block text-sm font-medium text-slate-300"
                >
                  Objetivo Principal
                </label>
                <select
                  id="investmentGoals"
                  value={investmentGoals}
                  onChange={(e) => setInvestmentGoals(e.target.value)}
                  className="block w-full px-4 py-3 mt-1.5 bg-slate-950 text-white border border-slate-700/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all sm:text-sm"
                >
                  <option value="Retirement savings">Aposentadoria</option>
                  <option value="Buying a home">Compra de Imóvel</option>
                  <option value="Funding education">Educação / Faculdade</option>
                  <option value="Generating income">Geração de Renda</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="timeHorizon"
                  className="block text-sm font-medium text-slate-300"
                >
                  Horizonte de Tempo
                </label>
                <select
                  id="timeHorizon"
                  value={timeHorizon}
                  onChange={(e) => setTimeHorizon(e.target.value)}
                  className="block w-full px-4 py-3 mt-1.5 bg-slate-950 text-white border border-slate-700/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all sm:text-sm"
                >
                  <option value="Short-term">Curto Prazo</option>
                  <option value="Medium-term">Médio Prazo</option>
                  <option value="Long-term">Longo Prazo</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="riskTolerance"
                  className="block text-sm font-medium text-slate-300"
                >
                  Tolerância a Risco
                </label>
                <select
                  id="riskTolerance"
                  value={riskTolerance}
                  onChange={(e) => setRiskTolerance(e.target.value)}
                  className="block w-full px-4 py-3 mt-1.5 bg-slate-950 text-white border border-slate-700/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all sm:text-sm"
                >
                  <option value="Low">Baixa</option>
                  <option value="Medium">Média</option>
                  <option value="High">Alta</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="investmentExperience"
                  className="block text-sm font-medium text-slate-300"
                >
                  Experiência de Investimento
                </label>
                <select
                  id="investmentExperience"
                  value={investmentExperience}
                  onChange={(e) => setInvestmentExperience(e.target.value)}
                  className="block w-full px-4 py-3 mt-1.5 bg-slate-950 text-white border border-slate-700/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all sm:text-sm"
                >
                  <option value="Beginner">Iniciante</option>
                  <option value="Intermediate">Intermediário</option>
                  <option value="Advanced">Avançado</option>
                </select>
              </div>
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-400 font-medium text-center bg-red-950/30 py-2.5 rounded-lg border border-red-800/30">
              {error}
            </p>
          )}
          {success && (
            <p className="text-sm text-emerald-400 font-medium text-center bg-emerald-950/30 py-2.5 rounded-lg border border-emerald-800/30">
              {success}
            </p>
          )}
          <div>
            <button
              type="submit"
              className="flex justify-center w-full px-4 py-3.5 text-sm font-semibold text-white bg-brand-accent hover:bg-brand-accent/90 border border-transparent rounded-xl shadow-lg btn-primary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-accent cursor-pointer"
            >
              Cadastrar
            </button>
          </div>
        </form>
        <div className="text-sm text-center pt-2 border-t border-slate-800/80">
          <Link
            href="/login"
            className="font-semibold text-brand-accent hover:text-blue-400 transition-colors"
          >
            Já tem uma conta? Entrar
          </Link>
        </div>
      </div>
    </div>
  );
}
