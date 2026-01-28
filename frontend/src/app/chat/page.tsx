
"use client";

import { useState, useEffect } from "react";
import getApiUrl from "../../utils/api";
import Image from "next/image";

interface Message {
  text: string;
  isUser: boolean;
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [error, setError] = useState("");
  const [userId, setUserId] = useState<number | null>(null);
  const [streamingMessage, setStreamingMessage] = useState<string>("");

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
      } catch (error: any) {
        setError(error.message);
        window.location.href = "/login";
      }
    };

    fetchUser();
  }, []);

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
          streamedText += data[streamedText.length];
          setStreamingMessage(streamedText);
          if (streamedText.length === data.length) {
            clearInterval(interval);
            setMessages([...newMessages, { text: data, isUser: false }]);
            setStreamingMessage("");
          }
        }, 50);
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
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100">
      <div className="w-full max-w-2xl p-4 bg-white rounded-lg shadow-md">
        <div className="flex-grow h-96 p-4 overflow-y-auto">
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
