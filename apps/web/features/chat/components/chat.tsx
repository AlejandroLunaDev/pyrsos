"use client";

import { useState } from "react";

type ChatMessage = { role: "user" | "assistant"; content: string };

export function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;

    const history: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let reply = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += decoder.decode(value, { stream: true });
        setMessages([...history, { role: "assistant", content: reply }]);
      }
    } catch {
      setMessages([...history, { role: "assistant", content: "Não consegui responder agora. Tente de novo." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Hackathon</h1>

      <ol className="flex flex-1 flex-col gap-3" aria-live="polite">
        {messages.map((m, i) => (
          <li
            key={i}
            className={`whitespace-pre-wrap rounded-lg px-4 py-2 ${
              m.role === "user" ? "self-end bg-zinc-800 text-zinc-50" : "self-start bg-zinc-100 text-zinc-900"
            }`}
          >
            {m.content || "…"}
          </li>
        ))}
      </ol>

      <form onSubmit={send} className="flex gap-2">
        <label htmlFor="message" className="sr-only">
          Mensagem
        </label>
        <input
          id="message"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escreva uma mensagem"
          className="flex-1 rounded-lg border border-zinc-400 px-4 py-2"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
        >
          Enviar
        </button>
      </form>
    </main>
  );
}
