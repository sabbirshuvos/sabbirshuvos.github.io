import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowRight,
  RotateCcw,
  ShieldAlert,
  AudioLines,
  Send,
  UserRoundCog,
} from "lucide-react";
import { Modal, Btn, Form, Field, money, RideSelect, useApp } from "./base";
import { respond, detectKind } from "./assistant";
const examples = [
  "My car won’t start",
  "ব্রেক করলে শব্দ হয়",
  "Steering kape",
  "Not sure",
];
function clip(t) {
  return t.length > 500 ? t.slice(0, 245) + " … " + t.slice(-248) : t;
}
export function Assist({ initial = {} }) {
  const { d, open } = useApp();
  const [kind, choose] = useState(
    detectKind(initial.question || "", initial.kind || "Car"),
  );
  const [input, set] = useState("");
  const [history, save] = useState(() =>
    initial.question
      ? [
          {
            q: initial.question,
            a: respond({}, initial.question, null, kind, d.services),
          },
        ]
      : [],
  );
  const scroller = useRef(),
    field = useRef();
  const last = history.at(-1)?.a || {};
  const lang = last.bn ? 1 : 0,
    svc = d.services.find((s) => s.id === last.service);
  const note = clip(history.map((x) => x.q).join(" / "));
  const submit = (q, key) => {
    q = q.trim();
    if (!q) return;
    const k = detectKind(q, kind);
    choose(k);
    const result = respond(last, q, key, k, d.services);
    save([...history, { q, a: result }].slice(-18));
    set("");
    field.current?.focus({ preventScroll: true });
  };
  function restart() {
    set("");
    save([]);
    field.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    let e = scroller.current;
    if (e) e.scrollTop = e.scrollHeight;
  }, [history]);
  const book = (service) =>
    open("book", {
      kind,
      service,
      concern: note,
      vehicle: d.vehicles?.find(
        (x) => x.kind === kind && x.id === initial.vehicle,
      )?.id,
      fromChat: true,
    });
  return (
    <Modal title="AutoCare AI" className="advisor">
      <div className="chatControls spread">
        <RideSelect
          kind={kind}
          set={(k) => {
            if (k !== kind) {
              choose(k);
              restart();
            }
          }}
        />
        <button className="reset" onClick={restart}>
          <RotateCcw size={15} /> New chat
        </button>
      </div>
      <div ref={scroller} className="thread">
        <div className="bubble first">
          <div className="who">
            <AudioLines size={17} /> SERVICE ADVISOR
          </div>
          Tell me what you noticed and when. I can suggest a check and explain
          its cost.
          <p lang="bn">বাংলা, Banglish বা English-এ প্রশ্ন করো।</p>
        </div>
        <div aria-live="polite" role="log">
          {history.map((m, i) => (
            <div className="exchange" key={i}>
              <p className="mine">{m.q}</p>
              <div
                className={"bubble " + (m.a.urgent ? "hazard" : "")}
                lang={m.a.bn ? "bn" : "en"}
              >
                <div className="who">
                  {m.a.urgent ? (
                    <>
                      <ShieldAlert size={18} /> SAFETY FIRST
                    </>
                  ) : (
                    <>
                      <AudioLines size={17} /> AUTOCARE AI
                    </>
                  )}
                </div>
                {m.a.answer}
              </div>
            </div>
          ))}
        </div>
        {svc && (
          <div className="suggest">
            <div className="spread">
              <div>
                <small>{lang ? "প্রস্তাবিত পরীক্ষা" : "Suggested check"}</small>
                <h3>{svc.title}</h3>
              </div>
              <span
                className="part"
                style={{
                  "--col": (svc.id - 1) % 4,
                  "--row": Math.floor((svc.id - 1) / 4),
                }}
              />
            </div>
            <div className="spread">
              <div>
                <b>{money(svc[kind.toLowerCase()])}</b>
                <p>
                  {kind} · {svc.minutes} min · Labour
                </p>
              </div>
              <Btn onClick={() => book(svc.id)}>
                Review booking <ArrowRight size={16} />
              </Btn>
            </div>
          </div>
        )}
        {!last.urgent && (
          <div className="replies">
            {!history.length &&
              examples.map((e) => (
                <button type="button" key={e} onClick={() => submit(e)}>
                  {e}
                </button>
              ))}
            {last.choices?.map((c) => (
              <button
                type="button"
                key={c[0]}
                onClick={() => submit(c[lang], c[2])}
              >
                {c[lang]}
              </button>
            ))}
            {svc && (
              <button
                type="button"
                onClick={() =>
                  submit(lang ? "খরচ কত?" : "How much will it cost?")
                }
              >
                {lang ? "খরচ কত?" : "How much?"}
              </button>
            )}
            {history.length > 0 && !svc && !last.uncertain && (
              <button
                type="button"
                onClick={() =>
                  submit(lang ? "বুঝতে পারছি না" : "Not sure", "unknown")
                }
              >
                {lang ? "নিশ্চিত নই" : "Not sure"}
              </button>
            )}
          </div>
        )}
        {history.length > 0 && !last.urgent && (
          <div className="handoffs">
            <button
              className="textbtn"
              onClick={() => open("ask", { kind, issue: note })}
            >
              <UserRoundCog size={17} /> Ask the workshop
            </button>
            {last.uncertain && (
              <button className="textbtn" onClick={() => book(8)}>
                View full inspection <ArrowRight size={14} />
              </button>
            )}
          </div>
        )}
        {last.urgent && (
          <p className="emergencyNote">
            This chat cannot dispatch help. Do not wait for a reply.
          </p>
        )}
      </div>
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
      >
        <input
          ref={field}
          aria-label="Message AutoCare AI"
          maxLength={350}
          value={input}
          onChange={(e) => set(e.target.value)}
          placeholder={lang ? "আরও বিস্তারিত বলো…" : "Ask a follow-up…"}
        />
        <button disabled={!input.trim()} aria-label="Send message">
          <ArrowUp size={21} />
        </button>
      </form>
      <small className="disclaimer">
        Offline suggestions · A mechanic must confirm the cause.
      </small>
    </Modal>
  );
}
export function AskWorkshop({ initial }) {
  const { d, act, remember, open } = useApp();
  return (
    <Modal title="Ask the workshop">
      <div className="inset mb-4">
        <b>{initial.kind} · Request a human review</b>
        <p>
          {d.pages ? (
            "This is a browser demo. The note stays in this browser. Switch to Manager or Admin in Support to reply."
          ) : (
            <>
              This sends only the note below to the workshop for a reply in
              Support. No appointment or charge. For urgent situations, contact
              local assistance directly.
            </>
          )}
        </p>
      </div>
      <Form
        submit={(a) => {
          const ticket = { kind: initial.kind, issue: a.issue };
          if (!d.me) {
            remember({ ask: ticket });
            open("login");
            return;
          }
          act("ticket", ticket, "Sent to the workshop", { go: "Support" });
        }}
      >
        <Field
          name="issue"
          type="textarea"
          label="Review your note"
          defaultValue={initial.issue}
          rows={5}
          maxLength={500}
          required
        />
        <Btn>
          <Send size={16} />
          {d.me
            ? "Send request"
            : d.pages
              ? "Choose a demo role"
              : "Sign in to continue"}
        </Btn>
      </Form>
    </Modal>
  );
}
