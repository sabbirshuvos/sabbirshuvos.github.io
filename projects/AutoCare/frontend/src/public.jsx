import { MessageCircleMore as MessageIcon } from "lucide-react";
import { useState, useEffect } from "react";
import {
  AudioLines,
  Send,
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  ArrowDownRight,
  ChevronLeft,
  CarFront,
  Bike,
  ScanLine,
  Wrench,
  ShieldCheck,
  CalendarDays,
  Sparkles,
  MapPin,
  Clock,
  Check,
  LogIn,
} from "lucide-react";
import {
  Logo,
  roles,
  ServiceIcon,
  useApp,
  Form,
  Field,
  Btn,
  Modal,
  RideSelect,
  money,
} from "./base";
export function Login({ mode }) {
  const { open, request, d } = useApp(),
    reg = mode === "register",
    change = mode === "password";
  const required = !!d.me?.must_change;
  if (d.pages)
    return (
      <Modal title="Choose a demo role">
        <Demo />
      </Modal>
    );
  return (
    <Modal
      title={
        reg
          ? "Create an account"
          : change
            ? "Set a new password"
            : "Welcome back"
      }
      locked={required}
    >
      {required && (
        <p className="mb-4">
          Change your temporary password to continue. Sign in again with your
          new one.
        </p>
      )}
      <Form
        submit={(a) =>
          request(
            change ? "do/password" : mode,
            a,
            change ? "Password changed. Sign in again." : "Signed in.",
            { auth: true },
          )
        }
      >
        {reg && (
          <Field
            label="Full name"
            name="name"
            maxLength="75"
            autoComplete="name"
          />
        )}
        {change ? (
          <Field
            name="old"
            label="Current password"
            type="password"
            autoComplete="current-password"
          />
        ) : (
          <Field label="Email" type="email" name="email" autoComplete="email" />
        )}
        <Field
          label={change ? "New password" : "Password"}
          type="password"
          name="password"
          autoComplete={reg || change ? "new-password" : "current-password"}
          minLength={10}
          placeholder="At least 10 characters"
        />
        <Btn>
          {reg
            ? "Register as customer"
            : change
              ? "Change password"
              : "Sign in"}{" "}
          <ArrowRight size={18} />
        </Btn>
      </Form>
      {!change && (
        <button
          className="textbtn mt-5"
          onClick={() => open(reg ? "login" : "register")}
        >
          {reg
            ? "Already registered? Sign in"
            : "New to AutoCare? Create an account"}
        </button>
      )}
      {d.demo && !change && (
        <div className="mt-6">
          <Demo />
        </div>
      )}
      {required && (
        <button
          className="textbtn mt-4"
          onClick={() => request("logout", {}, "", { auth: true })}
        >
          Sign out
        </button>
      )}
    </Modal>
  );
}
export function Demo() {
  const { d, request } = useApp();
  const [reset, confirmReset] = useState(false);
  return (
    <div className="inset">
      <b>{d.pages ? "Browser demo" : "Local demo"}</b>
      <p className="mb-3">
        {d.pages
          ? "Try all four roles on this browser. Use sample details only. No real appointments or messages are sent."
          : "Explore the same workshop from four perspectives."}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {roles.map((role) => (
          <Btn
            key={role}
            kind="light"
            onClick={() =>
              request("demo", { role }, role + " demo", { auth: true })
            }
          >
            {role}
          </Btn>
        ))}
      </div>
      {d.pages &&
        d.me &&
        d.people
          ?.filter((p) => p.active && p.id >= 5)
          .map((p) => (
            <button
              className="textbtn mt-3 mr-4"
              key={p.id}
              onClick={() =>
                request("demo", { id: p.id }, p.name, { auth: true })
              }
            >
              {p.role} · {p.name}
            </button>
          ))}
      {d.pages &&
        (reset ? (
          <div className="stack mt-4">
            <p>
              Clear all AutoCare demo changes in this browser and restore sample
              data?
            </p>
            <Btn
              onClick={() =>
                request("reset", {}, "Sample data restored", { auth: true })
              }
            >
              Restore sample data
            </Btn>
            <button type="button" onClick={() => confirmReset(false)}>
              Keep my changes
            </button>
          </div>
        ) : (
          <button className="textbtn mt-4" onClick={() => confirmReset(true)}>
            Reset demo
          </button>
        ))}
    </div>
  );
}
export function Services({ kind, set }) {
  const { d, open } = useApp();
  return (
    <section id="services" className="catalog">
      <div className="spread">
        <div>
          <div className="kicker">Service menu</div>
          <h2>Workshop services</h2>
        </div>
        <RideSelect kind={kind} set={set} />
      </div>
      <div className="cards">
        {d.services.map((s) => (
          <button
            className="service"
            key={s.id}
            onClick={() => open("book", { service: s.id, kind })}
          >
            <div className="partStage">
              <span
                className="part"
                aria-hidden="true"
                style={{
                  "--col": (s.id - 1) % 4,
                  "--row": Math.floor((s.id - 1) / 4),
                }}
              />
              <span className="goarrow">
                <ArrowUpRight size={17} />
              </span>
            </div>
            <h3>{s.title}</h3>
            <p>{s.description}</p>
            <div className="spread">
              <b>{money(s[kind.toLowerCase()])}</b>
              <small className="flex gap-1 items-center">
                <Clock size={14} />
                {s.minutes} min
              </small>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
export function Home() {
  const { d, open } = useApp();
  const [kind, set] = useState("Car"),
    [input, write] = useState("");
  function ask(q = "") {
    open("assist", { kind, question: q.trim() });
  }
  return (
    <div className="public">
      <div className="darkTop">
        <nav className="outer spread">
          <a href="#top" aria-label="AutoCare home">
            <Logo />
          </a>
          <div className="links">
            <button onClick={() => ask()}>
              <AudioLines size={17} /> AI advisor
            </button>
            <a href="#services">Services</a>
            <a href="#process">How it works</a>
          </div>
          <div className="navButtons">
            {!d.pages && <button onClick={() => open("login")}>Sign in</button>}
            <Btn onClick={() => open(d.demo ? "demo" : "register")}>
              {d.demo ? "Explore demo" : "Get started"}
              <ArrowUpRight size={17} />
            </Btn>
          </div>
        </nav>
        <section className="heroNew outer">
          <img
            className="heroArt"
            key={kind}
            src={kind === "Car" ? "./coupe.webp" : "./bike.webp"}
            alt={
              kind === "Car"
                ? "Midnight blue sports coupe"
                : "Midnight blue motorcycle"
            }
          />
          <div className="askPitch">
            <div className="signal">
              <i /> Dhaka · Car & bike workshop
            </div>
            <h1>
              {kind} trouble?
              <br />
              <em>Ask AutoCare.</em>
            </h1>
            <p>
              Describe a symptom. Get possible causes, compare costs and book
              the right service.
            </p>
            <form
              className="questionBar"
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
            >
              <AudioLines size={25} />
              <input
                maxLength={350}
                placeholder="What’s happening with your ride?"
                aria-label="Describe a symptom"
                value={input}
                onChange={(e) => write(e.target.value)}
              />
              <button aria-label="Ask AutoCare" type="submit">
                <ArrowRight size={22} />
              </button>
            </form>
            <div className="examples">
              {["Won’t start", "Brake noise", "গাড়ি কাঁপে"].map((x) => (
                <button key={x} onClick={() => ask(x)}>
                  {x}
                </button>
              ))}
            </div>
          </div>
          <div className="kindSelector">
            <RideSelect kind={kind} set={set} />
          </div>
        </section>
      </div>
      <main className="outer">
        <div className="shortcuts">
          {[
            [
              CalendarDays,
              "Book a service",
              "Choose a date & time",
              () => open("book", { kind }),
            ],
            [
              ScanLine,
              "Track a repair",
              "View service progress",
              () => open("login"),
            ],
            [
              MessageIcon,
              "Ask the workshop",
              "Get a human opinion",
              () => open("ask", { kind, issue: input }),
            ],
          ].map(([I, name, copy, fn]) => (
            <button key={name} onClick={fn}>
              <span>
                <I size={23} />
              </span>
              <div>
                <b>{name}</b>
                <p>{copy}</p>
              </div>
              <ChevronRight size={18} />
            </button>
          ))}
        </div>
        <Services {...{ kind, set }} />
        <section id="process" className="process">
          <div className="kicker">How it works</div>
          <h2>From question to pickup</h2>
          <div className="grid md:grid-cols-3 gap-6 mt-7">
            {[
              [
                AudioLines,
                "Describe the problem",
                "Ask in English, বাংলা or Banglish. If the cause is unclear, send your own notes to the workshop.",
              ],
              [
                ShieldCheck,
                "Approve your quote",
                "Choose a slot, review the inspection and ask for changes before any parts are used.",
              ],
              [
                Wrench,
                "Track the repair",
                "See progress, review photos and get a PDF invoice after a simulated payment.",
              ],
            ].map(([I, t, p]) => (
              <div key={t}>
                <I />
                <h3>{t}</h3>
                <p>{p}</p>
              </div>
            ))}
          </div>
        </section>
        <footer className="spread">
          <Logo />
          <small className="creator">
            Created by{" "}
            <a
              href="https://github.com/sabbirshuvos"
              target="_blank"
              rel="noopener noreferrer"
            >
              Md. Sabbir Ahmmed Shuvo <ArrowUpRight size={14} />
            </a>
          </small>
          <small>
            Dhaka, Bangladesh ·{" "}
            {d.pages ? "Browser demo · Sample data only" : "Simulated payments"}
          </small>
        </footer>
      </main>
    </div>
  );
}
