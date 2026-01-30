"use client";
import { useState, useEffect } from "react";
import getApiUrl from "../../utils/api";
import Image from "next/image";

const UserIcon = ({ onClick }: { onClick: () => void }) => (
  <svg onClick={onClick} className="w-8 h-8 text-gray-600 cursor-pointer" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
  </svg>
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
          throw new Error("Failed to fetch user data");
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
        throw new Error("Failed to clear chat history");
      }
      setMessages([]);
      setSidebarMessage("Chat history cleared successfully.");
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
        throw new Error("Failed to update investments");
      }
      setSidebarMessage("Investments updated successfully.");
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
        const errorData = await response.json();
        throw new Error(errorData.detail || "Failed to get response from AI");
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
        }, 20);
      } else if (data.error) {
        setError(data.error);
      } else {
        setError("Unexpected response format from the server.");
      }

    } catch (error: any) {
      setError(error.message);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 relative">
      {isSidebarOpen && (
        <div className="absolute top-4 right-4 w-64 bg-white p-4 rounded-lg shadow-lg z-10">
          <p className="font-bold text-gray-800">User Profile</p>
          <p className="text-sm text-gray-600 mb-4">{userEmail}</p>
          <button
            onClick={handleClearHistory}
            className="w-full px-4 py-2 mb-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            disabled={clearHistoryLoading}
          >
            {clearHistoryLoading ? "Clearing..." : "Clear Chat History"}
          </button>
          <button
            onClick={handleUpdateInvestments}
            className="w-full px-4 py-2 mb-4 text-sm font-medium text-white bg-green-600 rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
            disabled={updateInvestmentsLoading}
          >
            {updateInvestmentsLoading ? "Updating..." : "Update Investments"}
          </button>
          {sidebarMessage && <p className="text-sm text-gray-800 mt-2">{sidebarMessage}</p>}
          <button
            onClick={handleLogout}
            className="w-full px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
          >
            Logout
          </button>
        </div>
      )}
      <div className="w-full max-w-4xl p-4 bg-white rounded-lg shadow-md">
        <div className="flex justify-between items-center mb-4">
            <h1 className="text-2xl font-bold text-gray-900">InvestAI Chat</h1>
            <UserIcon onClick={() => setIsSidebarOpen(!isSidebarOpen)} />
        </div>
        <div className="flex-grow h-[700px] p-4 overflow-y-auto">
          {messages.map((msg, index) => (
            <div
              key={index}
              className={`flex items-start my-2 ${msg.isUser ? 'justify-end' : 'justify-start'}`}>
              {!msg.isUser && (
                  <Image
                      src="/investai_logo_chat.png"
                      alt="Assistant"
                      width={40}
                      height={40}
                      className="mr-2 rounded-full"
                  />
              )}
              <div>
                <p className={`font-bold ${msg.isUser ? 'text-right' : 'text-left'}`}>{msg.isUser ? 'You' : 'Assistant'}</p>
                <div
                  className={`p-3 rounded-2xl ${msg.isUser ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-900'}`}>
                  {msg.text}
                </div>
              </div>
            </div>
          ))}
          {streamingMessage && (
            <div className="flex items-start my-2 justify-start">
              <Image
                src="/investai_logo_chat.png"
                alt="Assistant"
                width={40}
                height={40}
                className="mr-2 rounded-full"
              />
              <div>
                <p className="font-bold text-left">Assistant</p>
                <div className="p-3 rounded-2xl bg-gray-200 text-gray-900">
                  {streamingMessage}
                </div>
              </div>
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
        <form onSubmit={handleSubmit} className="flex p-4 bg-white border-t">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-grow px-3 py-2 text-gray-900 border border-gray-300 rounded-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
            placeholder="Type your message..."
          />
          <button
            type="submit"
            className="px-4 py-2 ml-2 text-white bg-indigo-600 rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
