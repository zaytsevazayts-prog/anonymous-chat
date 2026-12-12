"use client";

import { useEffect, useRef, useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

type ChatMessage = { id: string; match_id: string; sender_id: string; body: string; created_at: string };
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export default function Home() {
  const [client, setClient] = useState<SupabaseClient | null>(null);
  const [status, setStatus] = useState("Нажми «Начать», чтобы найти собеседника.");
  const [busy, setBusy] = useState(false);
  const [matched, setMatched] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [matchId, setMatchId] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const channelRef = useRef<any>(null);

  useEffect(() => {
    if (!url || !key) return;
    setClient(createClient(url, key));
    let id = localStorage.getItem("merrivil_session");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("merrivil_session", id);
    }
    setSessionId(id);
  }, []);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  async function leave() {
    if (!client || !sessionId) return;
    if (channelRef.current) {
      await channelRef.current.unsubscribe();
      channelRef.current = null;
    }
    if (matchId) await client.rpc("leave_chat", { p_session_id: sessionId, p_match_id: matchId });
    setMatched(false); setMatchId(""); setMessages([]);
    setStatus("Чат завершён. Можно найти нового собеседника.");
  }

  async function findPartner() {
    if (!client || !sessionId || busy) return;
    setBusy(true); setMatched(false); setMessages([]);
    setStatus("Ищем собеседника…");
    try {
      const { data, error } = await client.rpc("find_partner", { p_session_id: sessionId });
      if (error) throw error;
      if (!data?.match_id) {
        setStatus("Вы в очереди. Ожидаем второго участника…");
        // Poll briefly; RPC checks whether another user has paired this session.
        const poll = async () => {
          for (let i = 0; i < 30; i++) {
            await new Promise(r => setTimeout(r, 2000));
            const result = await client.rpc("get_my_match", { p_session_id: sessionId });
            if (result.data?.match_id) { await activate(result.data.match_id); return; }
          }
          setStatus("Пока никого нет. Нажми «Искать снова», чтобы продолжить.");
        };
        void poll();
      } else {
        await activate(data.match_id);
      }
    } catch (e: any) {
      setStatus(e?.message || "Не удалось подключиться. Проверь настройки Supabase.");
    } finally { setBusy(false); }
  }

  async function activate(id: string) {
    if (!client) return;
    setMatchId(id); setMatched(true); setStatus("Собеседник найден. Можно общаться.");
    const { data } = await client.from("chat_messages").select("*").eq("match_id", id).order("created_at");
    setMessages(data || []);
    const ch = client.channel("match-" + id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: "match_id=eq." + id },
        (payload) => setMessages(prev => prev.some(m => m.id === (payload.new as ChatMessage).id) ? prev : [...prev, payload.new as ChatMessage]))
      .subscribe();
    channelRef.current = ch;
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!client || !matched || !body || body.length > 1000) return;
    setDraft("");
    const { error } = await client.rpc("send_chat_message", {
      p_session_id: sessionId, p_match_id: matchId, p_body: body
    });
    if (error) { setDraft(body); setStatus("Сообщение не отправлено: " + error.message); }
  }

  async function report() {
    if (!client || !matched) return;
    const reason = window.prompt("Кратко опиши причину жалобы:");
    if (!reason?.trim()) return;
    const { error } = await client.rpc("report_chat_user", {
      p_session_id: sessionId, p_match_id: matchId, p_reason: reason.trim().slice(0, 500)
    });
    setStatus(error ? "Не удалось отправить жалобу." : "Жалоба отправлена. Чат завершён.");
    await leave();
  }

  return <main className="shell">
    <header><div className="logo">merrivil<span>.</span></div><div className="tag">АНОНИМНЫЙ ЧАТ</div></header>
    <section className="intro">
      <div className="eyebrow">БЕЗ РЕГИСТРАЦИИ</div>
      <h1>Иногда проще<br/><em>с незнакомцем.</em></h1>
      <p>Один собеседник. Один разговор. Без профилей и лишних вопросов.</p>
    </section>
    <section className="chat">
      <div className="chatTop"><span className={"dot " + (matched ? "online" : "")}></span><span>{matched ? "СОБЕСЕДНИК НАЙДЕН" : "СЛУЧАЙНОЕ ПОДКЛЮЧЕНИЕ"}</span><small>{matched ? "1 НА 1" : "ОЖИДАНИЕ"}</small></div>
      <div className="status">{status}</div>
      <div className="messages">
        {matched && messages.map(m => <div key={m.id} className={"bubble " + (m.sender_id === sessionId ? "mine" : "theirs")}>{m.body}</div>)}
        {!matched && <div className="empty"><div className="emptyIcon">↗</div><b>Твоё следующее знакомство<br/>может начаться здесь.</b><span>Нажми кнопку ниже.</span></div>}
        <div ref={bottom}/>
      </div>
      {matched && <form className="composer" onSubmit={sendMessage}><input value={draft} onChange={e => setDraft(e.target.value)} maxLength={1000} placeholder="Напиши сообщение…" /><button type="submit" disabled={!draft.trim()}>↑</button></form>}
      <div className="actions">
        {!matched ? <button className="primary" onClick={findPartner} disabled={!client || busy}>{busy ? "ПОДКЛЮЧАЕМ…" : "НАЧАТЬ ОБЩЕНИЕ"} <span>→</span></button> :
          <><button className="secondary" onClick={leave}>ЗАВЕРШИТЬ</button><button className="primary" onClick={async () => { await leave(); await findPartner(); }}>СЛЕДУЮЩИЙ →</button><button className="report" onClick={report}>Пожаловаться</button></>}
      </div>
    </section>
    <footer><span>merrivil © 2026</span><span>Не сообщай незнакомцам личные данные.</span><a href="/privacy">Конфиденциальность</a></footer>
    {(!url || !key) && <div className="setup">Для запуска добавь ключи Supabase в файл <code>.env.local</code>. Инструкция — в README.</div>}
  </main>;
}
