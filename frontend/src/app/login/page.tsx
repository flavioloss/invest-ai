'use client';
 
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import getApiUrl from "../../utils/api";
 
// Define the Toast component here or in a separate file
const Toast = ({ message, duration, onDismiss }: { message: string, duration: number, onDismiss: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss();
    }, duration);
 
    return () => {
      clearTimeout(timer);
    };
  }, [duration, onDismiss]);
 
  return (
    <div className="fixed bottom-5 right-5 bg-red-900/90 text-red-200 border border-red-700/50 backdrop-blur-md p-4 rounded-xl shadow-2xl z-50">
      <div className="flex justify-between items-center gap-4">
        <span className="font-medium text-sm">{message}</span>
      </div>
      <div className="absolute bottom-0 left-0 w-full bg-red-950 h-1 rounded-b-xl overflow-hidden">
        <div
          className="bg-red-500 h-1 animate-shrink"
          style={{ '--shrink-duration': `${duration}ms` } as React.CSSProperties}
        ></div>
      </div>
    </div>
  );
};

 
export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
 
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
 
    const formData = new URLSearchParams();
    formData.append("username", email);
    formData.append("password", password);
 
    try {
      const response = await fetch(`${getApiUrl()}/token`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });
 
      if (!response.ok) {
        throw new Error("Falha no login");
      }
 
      const data = await response.json();
      // Store the token securely (e.g., in localStorage or a cookie)
      localStorage.setItem("token", data.access_token);
      setSuccess("Login bem-sucedido! Redirecionando...");
      setTimeout(() => {
        // Take the user to their signed-in dashboard.
        window.location.href = "/dashboard";
      }, 2000);
    } catch (error) {
      setError("E-mail ou senha inválidos");
    }
  };
 
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-tr from-brand-dark via-slate-900 to-slate-950 text-slate-100 p-4">
      <div className="flex justify-center mb-8 transform hover:scale-105 transition-transform duration-300">
        <Image
          src="/investai_logo.png"
          alt="InvestAI Logo"
          width={180}
          height={180}
          priority
        />
      </div>
      <div className="w-full max-w-md p-8 space-y-6 bg-slate-900/60 backdrop-blur-md border border-slate-800/80 rounded-2xl shadow-2xl">
        <h1 className="text-2xl font-bold text-center text-white tracking-tight">
          Entrar no InvestAI
        </h1>
        <form className="space-y-5" onSubmit={handleSubmit}>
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
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Sua senha"
              className="block w-full px-4 py-3 mt-1.5 bg-slate-950/80 border border-slate-700/80 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all sm:text-sm"
            />
          </div>
          {success && (
            <p className="text-sm text-emerald-400 font-medium text-center bg-emerald-950/30 py-2 rounded-lg border border-emerald-800/30">
              {success}
            </p>
          )}
          <div>
            <button
              type="submit"
              className="flex justify-center w-full px-4 py-3 text-sm font-semibold text-white bg-brand-accent hover:bg-brand-accent/90 border border-transparent rounded-xl shadow-lg btn-primary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-accent cursor-pointer"
            >
              Entrar
            </button>
          </div>
        </form>
        <div className="text-sm text-center pt-2 border-t border-slate-800/80">
          <Link
            href="/register"
            className="font-semibold text-brand-accent hover:text-blue-400 transition-colors"
          >
            Não tem uma conta? Cadastre-se
          </Link>
        </div>
      </div>
      {error && (
        <Toast
          message={error}
          duration={3000}
          onDismiss={() => setError("")}
        />
      )}
    </div>
  );
}
