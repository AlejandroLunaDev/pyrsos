"use client";

import type { AssistantMessage, DispatchProposal } from "@repo/contracts";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { createDispatch } from "@/features/dispatches/actions";
import { PRIORITY_LABEL } from "@/features/fires/components/priority";
import { ask } from "../actions";

type Line = { role: "user" | "assistant"; content: string; tools?: string[]; proposal?: DispatchProposal | null };

const SUGGESTIONS = ["Qual foco é mais urgente agora?", "Onde está a equipe?", "Como está o clima?"];

/** The conversation with the llama: one question at a time, its answer after the API queried the data. */
export function Chat({ conversationId, teamId, history }: { conversationId?: string; teamId?: string; history: AssistantMessage[] }) {
  const [lines, setLines] = useState<Line[]>(history.map((m) => ({ role: m.role, content: m.content })));
  const [id, setId] = useState(conversationId);
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lines, pending]);

  function send(question: string) {
    const message = question.trim();
    if (!message || pending) return;
    setLines((l) => [...l, { role: "user", content: message }]);
    setText("");
    setError(undefined);
    start(async () => {
      const result = await ask({ message, conversationId: id, teamId });
      if (!result.reply) return setError(result.error);
      const { reply } = result;
      setLines((l) => [...l, { role: "assistant", content: reply.message.content, tools: reply.tools, proposal: reply.proposal }]);
      if (!id) {
        setId(reply.conversationId);
        // The URL keeps the conversation: reload and back reopen it.
        window.history.replaceState(null, "", `/chat?c=${reply.conversationId}${teamId ? `&equipe=${teamId}` : ""}`);
      }
    });
  }

  return (
    <>
      <div className="flex flex-1 flex-col gap-2.5 px-4 py-3.5" aria-live="polite">
        {lines.length === 0 && (
          <p className="self-start rounded-[18px_18px_18px_4px] bg-surface px-3.5 py-2.5 text-[15px] font-semibold leading-snug shadow-[0_2px_0_#eadfcc]">
            Oi! Pergunte sobre os focos, a equipe ou o clima. Só respondo com os dados do INPE e da sua equipe.
          </p>
        )}
        {lines.map((line, i) =>
          line.role === "user" ? (
            <p key={i} className="max-w-[80%] self-end whitespace-pre-wrap rounded-[18px_18px_4px_18px] bg-primary px-3.5 py-2.5 text-[15px] font-semibold text-white">
              {line.content}
            </p>
          ) : (
            <div key={i} className="flex flex-col gap-1.5">
              <div className="flex max-w-[86%] flex-col gap-1 self-start rounded-[18px_18px_18px_4px] bg-surface px-3.5 py-2.5 text-[15px] font-semibold leading-snug shadow-[0_2px_0_#eadfcc]">
                <Markdown text={line.content} />
              </div>
              {line.tools && line.tools.length > 0 && <span className="text-[11px] font-bold text-muted">consultou: {line.tools.map((t) => t.replaceAll("_", " ")).join(", ")}</span>}
              {line.proposal && <Proposal proposal={line.proposal} />}
            </div>
          ),
        )}
        {pending && (
          <p role="status" className="self-start rounded-[18px_18px_18px_4px] bg-surface px-3.5 py-2.5 text-sm font-bold text-muted shadow-[0_2px_0_#eadfcc]">
            A Faísca está consultando os dados…
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-[#f3e6d6] px-3 py-2 text-sm font-bold text-[#7a4513]">
            {error}
          </p>
        )}
        <div ref={end} />
      </div>

      <div className="sticky bottom-0 flex flex-col gap-2 bg-bg pb-4 pt-2">
        <div className="flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" disabled={pending} onClick={() => send(s)} className="h-9 shrink-0 cursor-pointer rounded-xl border-2 border-[#d5ccbd] bg-surface px-2.5 text-[13px] font-extrabold hover:bg-sand disabled:opacity-60">
              {s}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
          className="flex gap-2 px-4"
        >
          <label htmlFor="ask" className="sr-only">
            Pergunte à Faísca
          </label>
          <input
            id="ask"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            autoComplete="off"
            placeholder="Pergunte à Faísca…"
            className="h-12 min-w-0 flex-1 rounded-2xl border-2 border-[#d5ccbd] bg-surface px-3.5 text-[15px] font-semibold outline-none focus:border-primary"
          />
          <button type="submit" aria-label="Enviar" disabled={pending || !text.trim()} className="flex size-12 cursor-pointer items-center justify-center rounded-2xl bg-primary hover:bg-primary-dark disabled:opacity-60">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
              <path d="M3 20 21 12 3 4l2 8z" />
            </svg>
          </button>
        </form>
      </div>
    </>
  );
}

/** Nothing is sent until the coordinator confirms: Confirmar is the same createDispatch as the fire screen. */
function Proposal({ proposal }: { proposal: DispatchProposal }) {
  const [state, action, pending] = useActionState(createDispatch.bind(null, proposal.teamId, proposal.fire ? proposal.fire.id : { lat: proposal.target.lat, lon: proposal.target.lon }), undefined);
  const [dismissed, setDismissed] = useState(false);
  const names = proposal.assignees.map((a) => a.name ?? "Convidado").join(", ");
  if (dismissed) return <span className="text-[11px] font-bold text-muted">Proposta descartada.</span>;
  return (
    <form action={action} className="flex flex-col gap-2.5 rounded-[18px] border-2 border-primary bg-surface p-3">
      <span className="text-xs font-extrabold text-primary">PROPOSTA DA FAÍSCA · {proposal.teamName}</span>
      <span className="text-[15px] font-extrabold leading-tight">
        Despachar {names} para {proposal.target.label}
        {proposal.fire && ` (prioridade ${PRIORITY_LABEL[proposal.fire.priority].toLowerCase()})`}?
      </span>
      <span className="text-xs font-semibold text-muted">{proposal.reason}</span>
      {proposal.assignees.map((a) => (
        <input key={a.userId} type="hidden" name="assignees" value={a.userId} />
      ))}
      <span className="text-xs font-semibold text-muted">Nada é enviado até você confirmar.</span>
      {state?.error && <p role="alert" className="text-sm font-bold text-alta">{state.error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending} className="h-11 flex-1 cursor-pointer rounded-[14px] bg-primary text-[15px] font-extrabold text-white shadow-[0_3px_0_#2c4229] hover:bg-primary-dark disabled:opacity-60">
          {pending ? "Despachando…" : "Confirmar despacho"}
        </button>
        <button type="button" onClick={() => setDismissed(true)} className="h-11 cursor-pointer rounded-[14px] border-2 border-[#d5ccbd] bg-surface px-3.5 text-sm font-extrabold hover:bg-sand">
          Agora não
        </button>
      </div>
    </form>
  );
}

/** The model writes a little Markdown: paragraphs, "- " items and **bold**. Rendered as text, never as HTML. */
function Markdown({ text }: { text: string }) {
  return text
    .split("\n")
    .filter((line) => line.trim())
    .map((line, i) => {
      const item = /^\s*[-*] /.test(line);
      const parts = line.replace(/^\s*[-*] /, "").split(/\*\*(.+?)\*\*/);
      const body = parts.map((part, j) => (j % 2 ? <b key={j} className="font-extrabold">{part}</b> : part));
      return item ? (
        <p key={i} className="flex gap-1.5">
          <span aria-hidden="true">•</span>
          <span>{body}</span>
        </p>
      ) : (
        <p key={i}>{body}</p>
      );
    });
}
