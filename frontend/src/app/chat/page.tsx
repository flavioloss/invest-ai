"use client";
import { useState, useEffect } from "react";
import getApiUrl from "../../utils/api";
import Image from "next/image";
import Link from "next/link";
import SafeMarkdown from "./SafeMarkdown";

const UserIcon = ({ onClick }: { onClick: () => void }) => (
  <button 
    onClick={onClick} 
    className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-900 border border-slate-800/85 hover:border-brand-accent/50 text-slate-400 hover:text-white transition-all active:scale-95 cursor-pointer shadow-md"
    aria-label="Perfil do usuário"
  >
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
    </svg>
  </button>
);

interface Message {
  text: string;
  isUser: boolean;
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [userId, setUserId] = useState<number | null>(null);
  const [userEmail, setUserEmail] = useState<string>("");
  const [streamingMessage, setStreamingMessage] = useState<string>("");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [clearHistoryLoading, setClearHistoryLoading] = useState(false);
  const [updateInvestmentsLoading, setUpdateInvestmentsLoading] = useState(false);
  const [sidebarMessage, setSidebarMessage] = useState("");

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) {
          window.location.href = "/login";
          return;
        }

        const response = await fetch(`${getApiUrl()}/users/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Falha ao obter dados do usuário");
        }

        const data = await response.json();
        setUserId(data.user_id);
        setUserEmail(data.email);
      } catch (error: any) {
        setError(error.message);
        window.location.href = "/login";
      }
    };

    fetchUser();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/login";
  };

  const handleClearHistory = async () => {
    setClearHistoryLoading(true);
    setSidebarMessage("");
    try {
      const response = await fetch(`${getApiUrl()}/clear_user_chat_history`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ user_id: userId }),
      });
      if (!response.ok) {
        throw new Error("Falha ao limpar histórico de chat");
      }
      setMessages([]);
      setSidebarMessage("Histórico do chat limpo com sucesso.");
    } catch (error: any) {
      setSidebarMessage(error.message);
    }
    setClearHistoryLoading(false);
  };

  const handleUpdateInvestments = async () => {
    setUpdateInvestmentsLoading(true);
    setSidebarMessage("");
    try {
      const response = await fetch(`${getApiUrl()}/update_user_investments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ user_id: userId }),
      });
      if (!response.ok) {
        throw new Error("Falha ao atualizar investimentos");
      }
      setSidebarMessage("Investimentos atualizados com sucesso.");
    } catch (error: any) {
      setSidebarMessage(error.message);
    }
    setUpdateInvestmentsLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || userId === null) return;
 
    const newMessages: Message[] = [...messages, { text: input, isUser: true }];
    setMessages(newMessages);
    setInput("");
    setStreamingMessage("");
    setError("");
 
    try {
      const response = await fetch(`${getApiUrl()}/invest_ai_chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          user_id: userId,
          user_message: input,
          use_memory: true,
        }),
      });
 
      if (!response.ok) {
        throw new Error("HTTP error");
      }
 
      const data = await response.json();
      if (typeof data === 'string') {
        let streamedText = "";
        const interval = setInterval(() => {
          if(streamedText.length < data.length) {
            streamedText += data[streamedText.length];
            setStreamingMessage(streamedText);
          } else {
            clearInterval(interval);
            setMessages([...newMessages, { text: data, isUser: false }]);
            setStreamingMessage("");
          }
        }, 12);
      } else {
        setMessages([...newMessages, { 
          text: "Desculpe, não consegui compreender sua mensagem. Tente enviar novamente, por favor", 
          isUser: false 
        }]);
      }
 
    } catch (error: any) {
      setMessages([...newMessages, { 
        text: "Desculpe, não consegui compreender sua mensagem. Tente enviar novamente, por favor", 
        isUser: false 
      }]);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-tr from-brand-dark via-slate-900 to-slate-950 text-slate-100 p-4 relative overflow-x-hidden">
      {isSidebarOpen && (
        <div className="absolute top-18 right-4 w-72 bg-slate-900/95 border border-slate-800/90 backdrop-blur-lg p-5 rounded-2xl shadow-2xl z-20 space-y-4 animate-in fade-in slide-in-from-top-3 duration-200">
          <div>
            <p className="font-semibold text-slate-200 text-sm">Perfil do Usuário</p>
            <p className="text-xs text-slate-400 break-all mt-0.5">{userEmail}</p>
          </div>
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <Link
              href="/dashboard"
              className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700/60 rounded-xl text-center block btn-secondary"
            >
              Voltar ao Painel
            </Link>
            <button
              onClick={handleClearHistory}
              className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-brand-blue hover:bg-blue-800 rounded-xl cursor-pointer btn-secondary"
              disabled={clearHistoryLoading}
            >
              {clearHistoryLoading ? "Limpando..." : "Limpar Histórico de Chat"}
            </button>
            <button
              onClick={handleUpdateInvestments}
              className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700/60 rounded-xl cursor-pointer btn-secondary"
              disabled={updateInvestmentsLoading}
            >
              {updateInvestmentsLoading ? "Atualizando..." : "Atualizar Investimentos"}
            </button>
            <Link
              href="/allocations"
              className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700/60 rounded-xl text-center block btn-secondary"
            >
              Gerenciar Alocações
            </Link>
          </div>
          {sidebarMessage && (
            <p className="text-xs font-medium text-sky-400 text-center bg-slate-950/50 py-1.5 px-2 rounded-lg border border-slate-800/50">
              {sidebarMessage}
            </p>
          )}
          <div className="pt-2 border-t border-slate-800/80">
            <button
              onClick={handleLogout}
              className="w-full px-4 py-2.5 text-xs font-semibold text-white bg-rose-950 hover:bg-rose-900 border border-rose-800/40 rounded-xl cursor-pointer btn-secondary"
            >
              Sair
            </button>
          </div>
        </div>
      )}
      <div className="w-full max-w-6xl xl:max-w-7xl 2xl:max-w-[90vw] bg-slate-900/50 border border-slate-800/80 rounded-2xl shadow-2xl backdrop-blur-md flex flex-col h-[90vh]">
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-800/80 bg-slate-950/30 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <Image
              src="/investai_icon.png"
              alt="Logo"
              width={32}
              height={32}
              className="object-contain"
            />
            <h1 className="text-lg font-bold text-white tracking-tight">Chat InvestAI</h1>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-800/80 px-2.5 py-2.5 text-[11px] font-semibold text-slate-200 transition hover:border-brand-accent/50 hover:bg-slate-800 hover:text-white sm:gap-2 sm:px-3.5 sm:text-xs"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M16 10H5m4 4-4-4 4-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Retornar ao painel
            </Link>
            <UserIcon onClick={() => setIsSidebarOpen(!isSidebarOpen)} />
          </div>
        </div>
        <div className="flex-grow p-6 overflow-y-auto space-y-4 bg-slate-950/20">
          {messages.map((msg, index) => (
            <div
              key={index}
              className={`flex items-start gap-3 ${msg.isUser ? 'justify-end' : 'justify-start'}`}
            >
              {!msg.isUser && (
                <div className="flex-shrink-0 relative w-9 h-9 rounded-full border border-slate-700/60 bg-slate-900 flex items-center justify-center overflow-hidden">
                  <Image
                    src="/investai_logo_chat.png"
                    alt="Assistant"
                    fill
                    sizes="36px"
                    className="object-cover"
                  />
                </div>
              )}
              <div className="max-w-[80%] flex flex-col">
                <p className={`text-[10px] font-semibold mb-1 tracking-wider ${msg.isUser ? 'text-blue-300 text-right' : 'text-sky-400 text-left'}`}>
                  {msg.isUser ? 'Você' : 'Assistente'}
                </p>
                <div
                  className={`px-4 py-3 rounded-2xl shadow-md ${
                    msg.isUser
                      ? 'bg-brand-accent text-white rounded-tr-none'
                      : 'bg-slate-950/80 border border-slate-800/80 text-slate-100 rounded-tl-none'
                  }`}
                >
                  {msg.isUser ? (
                    <p className="whitespace-pre-wrap leading-relaxed text-sm md:text-base">{msg.text}</p>
                  ) : (
                    <SafeMarkdown text={msg.text} />
                  )}
                </div>
              </div>
            </div>
          ))}
          {streamingMessage && (
            <div className="flex items-start gap-3 justify-start">
              <div className="flex-shrink-0 relative w-9 h-9 rounded-full border border-slate-700/60 bg-slate-900 flex items-center justify-center overflow-hidden">
                <Image
                  src="/investai_logo_chat.png"
                  alt="Assistant"
                  fill
                  sizes="36px"
                  className="object-cover"
                />
              </div>
              <div className="max-w-[80%] flex flex-col">
                <p className="text-[10px] font-semibold mb-1 tracking-wider text-sky-400 text-left">
                  Assistente
                </p>
                <div className="px-4 py-3 rounded-2xl bg-slate-950/80 border border-slate-800/80 text-slate-100 rounded-tl-none shadow-md">
                  <SafeMarkdown text={streamingMessage} />
                </div>
              </div>
            </div>
          )}
          {error && (
            <p className="text-xs font-semibold text-rose-400 text-center bg-rose-950/30 border border-rose-900/40 p-2.5 rounded-xl">
              {error}
            </p>
          )}
        </div>
        <form onSubmit={handleSubmit} className="flex p-4 bg-slate-950/40 border-t border-slate-800/80 rounded-b-2xl">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-grow px-4 py-3 bg-slate-950/80 border border-slate-700/60 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all sm:text-sm"
            placeholder="Digite sua mensagem..."
          />
          <button
            type="submit"
            className="px-6 py-3 ml-3 text-sm font-semibold text-white bg-brand-accent hover:bg-brand-accent/90 border border-transparent rounded-xl shadow-lg btn-primary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-accent cursor-pointer flex items-center justify-center"
          >
            Enviar
          </button>
        </form>
      </div>
    </div>
  );
}
