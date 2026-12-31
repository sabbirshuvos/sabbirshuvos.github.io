import { transport } from "./transport";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import {
  AudioLines,
  LayoutGrid,
  CalendarDays,
  CarFront,
  History,
  Wrench,
  Bell,
  ClipboardList,
  Users,
  Boxes,
  Wallet,
  Clock,
  TicketPercent,
  ShieldCheck,
  LogOut,
  Sun,
  Moon,
  MessageCircle,
  Settings,
  Menu,
  ArrowLeftRight,
  ChevronRight,
  UserRound,
  PanelLeftClose,
  X,
  LockKeyhole,
  RefreshCw,
} from "lucide-react";
import {
  useApp,
  Logo,
  Btn,
  Modal,
  Panel,
  Head,
  Context,
  Empty,
  active,
  Tag,
} from "./base";
import { Home, Login, Demo } from "./public";
import { Assist, AskWorkshop } from "./advisor";
import { Vehicle, Booking, Code } from "./booking";
import {
  Overview,
  Garage,
  Catalogue,
  List,
  Support,
  Reminder,
  remind,
} from "./customer";
import {
  Staff,
  Inventory,
  People,
  Offers,
  Reports,
  StaffModal,
  Attendance,
} from "./staff";
import { Job, Events } from "./job";
const links = {
  Overview: LayoutGrid,
  Garage: CarFront,
  Services: Wrench,
  Bookings: CalendarDays,
  History: History,
  Inventory: Boxes,
  Team: Users,
  Customers: UserRound,
  Attendance: Clock,
  Offers: TicketPercent,
  Reports: Wallet,
  Audit: ShieldCheck,
  Support: MessageCircle,
  Account: Settings,
};
function Nav() {
  const {
    d,
    page,
    go,
    open,
    customer,
    lead,
    admin,
    tech,
    request,
    menu,
    setMenu,
  } = useApp();
  const pages = customer
    ? ["Overview", "Garage", "Services", "Bookings", "History"]
    : tech
      ? ["Overview", "Bookings", "History", "Inventory", "Attendance"]
      : [
          "Overview",
          "Bookings",
          "History",
          "Inventory",
          "Customers",
          "Team",
          "Attendance",
          "Offers",
          "Reports",
          ...(admin ? ["Audit"] : []),
        ];
  function item(k) {
    const I = links[k],
      n =
        k === "Bookings"
          ? d.jobs.filter(active).length
          : k === "Inventory"
            ? d.stock.filter((x) => x.units <= x.reorder_at).length
            : k === "Support"
              ? d.tickets.filter((t) =>
                  customer ? t.reply && !t.acknowledged : !t.reply,
                ).length
              : 0;
    return (
      <button
        key={k}
        onClick={() => go(k)}
        className={page === k ? "current" : ""}
      >
        <I size={19} />
        {k === "Garage"
          ? "My garage"
          : k === "Bookings" && !customer
            ? "Work orders"
            : k}
        {n > 0 && <span>{n}</span>}
      </button>
    );
  }
  return (
    <>
      {menu && <div className="cover" onClick={() => setMenu(false)} />}
      <aside className={menu ? "show" : ""}>
        <div className="spread">
          <button onClick={() => go("Overview")}>
            <Logo />
          </button>
          <button
            className="mobile"
            onClick={() => setMenu(false)}
            aria-label="Close navigation"
          >
            <X />
          </button>
        </div>
        <div className="navgroup">
          <small>{customer ? "Workspace" : "Workshop"}</small>
          {pages.map(item)}
          {customer && (
            <button
              className="ainav"
              onClick={() => {
                setMenu(false);
                open("assist");
              }}
            >
              <AudioLines size={19} />
              AutoCare AI
            </button>
          )}
          <small>Manage</small>
          {item("Support")}
          {item("Account")}
        </div>
        <div className="mt-auto navgroup">
          {d.demo && (
            <button
              className="switchrole"
              onClick={() => {
                setMenu(false);
                open("demo");
              }}
            >
              <ArrowLeftRight size={17} />
              Switch demo role
            </button>
          )}
          <button
            onClick={() => request("logout", {}, "Signed out", { auth: true })}
          >
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
function Workspace() {
  const {
    d,
    go,
    open,
    page,
    customer,
    vehicle,
    setMenu,
    theme,
    setTheme,
    act,
    request,
    refresh,
  } = useApp();
  const notices = d.events.filter(
    (e) => e.id > d.me.last_seen && e.actor !== d.me.id && e.job_id,
  );
  const reminders = d.vehicles?.filter((v) => remind(v, d)) || [],
    alert =
      notices.length +
      reminders.length +
      d.tickets.filter((t) =>
        customer ? t.reply && !t.acknowledged : !t.reply,
      ).length;
  return (
    <div className="workspace">
      <Nav />
      <div className="rightside">
        <header>
          <div className="spread">
            <button
              className="mobile"
              onClick={() => setMenu(true)}
              aria-label="Open menu"
            >
              <Menu />
            </button>
            <b>{d.me.role} portal</b>
            {d.demo && (
              <button className="desktop" onClick={() => open("demo")}>
                <Tag>{d.pages ? "Browser demo" : "Local demo"}</Tag>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              className="icon desktop"
              aria-label="Refresh"
              onClick={refresh}
            >
              <RefreshCw size={18} />
            </button>
            <button
              className="icon"
              aria-label="Toggle theme"
              onClick={() => setTheme(theme === "dark" ? "graphite" : "dark")}
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <button
              className="icon relative"
              onClick={() => open("alerts")}
              aria-label="Notifications"
            >
              <Bell size={19} />
              {alert > 0 && <i className="new" />}
            </button>
            <button className="profile" onClick={() => go("Account")}>
              <span className="avatar">
                {d.me.name
                  .split(" ")
                  .slice(0, 2)
                  .map((s) => s[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <span className="desktop">
                <b>{d.me.name}</b>
                <p>{d.me.role}</p>
              </span>
            </button>
          </div>
        </header>
        <main key={page} className="stack workspace-main">
          {page === "Overview" ? (
            customer ? (
              <Overview />
            ) : (
              <Staff />
            )
          ) : page === "Garage" ? (
            <Garage filter={vehicle} />
          ) : page === "Services" ? (
            <Catalogue />
          ) : ["Bookings", "History"].includes(page) ? (
            <List history={page === "History"} />
          ) : page === "Inventory" ? (
            <Inventory />
          ) : page === "Attendance" ? (
            <Attendance />
          ) : page === "Reports" ? (
            <Reports />
          ) : page === "Offers" ? (
            <Offers />
          ) : page === "Audit" ? (
            <>
              <Head title="Activity log" sub="Latest 500 events · Dhaka time" />
              <Panel>
                <Events rows={d.events} />
              </Panel>
            </>
          ) : page === "Team" || page === "Customers" ? (
            <People customers={page === "Customers"} />
          ) : page === "Support" ? (
            <Support />
          ) : (
            <>
              <Head title="My account" />
              <Panel title={d.me.name}>
                <p>
                  {d.me.email} · {d.me.role}
                </p>
                <div className="flex flex-wrap mt-5 gap-3">
                  {!d.me.email.endsWith("@demo.invalid") && (
                    <Btn kind="ink" onClick={() => open("password")}>
                      <LockKeyhole size={15} />
                      Change password
                    </Btn>
                  )}
                  {d.demo && (
                    <Btn onClick={() => open("demo")}>Switch demo role</Btn>
                  )}
                  <Btn
                    kind="light"
                    onClick={() =>
                      request("logout", {}, "Signed out", { auth: true })
                    }
                  >
                    Sign out
                  </Btn>
                </div>
              </Panel>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
function Dialog({ kind, obj }) {
  const { d, act, go, customer } = useApp();
  if (d.me?.must_change) return <Login mode="password" />;
  if (!kind) return null;
  if (["login", "register", "password"].includes(kind))
    return <Login mode={kind} />;
  if (kind === "demo")
    return (
      <Modal title="Explore AutoCare">
        <Demo />
      </Modal>
    );
  if (kind === "job") return <Job id={obj} />;
  if (kind === "qr") return <Code {...obj} />;
  if (kind === "book") return <Booking initial={obj} />;
  if (kind === "assist") return <Assist initial={obj} />;
  if (kind === "ask") return <AskWorkshop initial={obj} />;
  if (kind === "vehicle")
    return <Vehicle v={obj?.id ? obj : undefined} preset={obj?.preset} />;
  if (kind === "alerts") {
    const reminders = d.vehicles?.filter((v) => remind(v, d)) || [],
      rows = d.events.filter((e) => e.job_id && e.actor !== d.me.id);
    const tickets = d.tickets.filter((t) =>
      customer ? t.reply && !t.acknowledged : !t.reply,
    );
    return (
      <Modal title="Notifications">
        {tickets.length > 0 && (
          <button className="line textbtn" onClick={() => go("Support")}>
            <MessageCircle size={18} />
            {tickets.length} {customer ? "new replies" : "open questions"} ·
            Support
          </button>
        )}
        {reminders.map((v) => (
          <Reminder v={v} key={v.id} />
        ))}
        {rows.some((e) => e.id > d.me.last_seen) && (
          <Btn
            kind="light"
            onClick={() =>
              act("seen", { event: d.events[0].id }, "Marked as read", {
                keep: true,
              })
            }
          >
            Mark read
          </Btn>
        )}
        <Events rows={rows} />
        {!rows.length && !reminders.length && !tickets.length && (
          <Empty>No alerts right now.</Empty>
        )}
      </Modal>
    );
  }
  return <StaffModal type={kind} />;
}
function App() {
  const [d, data] = useState(null),
    [page, setPage] = useState("Overview"),
    [menu, setMenu] = useState(false),
    [modal, put] = useState([]),
    [vehicle, filter] = useState(null),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [error, failed] = useState(false),
    [theme, setTheme] = useState(
      localStorage.theme === "graphite" ? "graphite" : "dark",
    );
  const timer = useRef(),
    intent = useRef(),
    serial = useRef(0),
    sending = useRef(false),
    lastUser = useRef();
  function notify(s) {
    say(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 4000);
  }
  function remember(o) {
    intent.current = o;
  }
  function open(kind, obj) {
    put([kind, obj]);
  }
  function close() {
    if (!sending.current) {
      put([]);
      remember(null);
      if (location.hash.startsWith("#visit-"))
        history.replaceState(null, "", location.pathname);
    }
  }
  function go(name) {
    setMenu(false);
    setPage(name);
    filter(null);
    put([]);
    window.scrollTo(0, 0);
    history.replaceState(null, "", location.pathname);
  }
  function deep(next) {
    let m = location.hash.match(/^#(visit|vehicle)-(\d+)$/);
    if (!m) return false;
    if (!next.me) {
      open("login");
      return true;
    }
    if (next.me.must_change) return true;
    if (m[1] === "visit") open("job", +m[2]);
    else if (next.vehicles?.some((v) => v.id === +m[2])) {
      setPage("Garage");
      filter(+m[2]);
      put([]);
    } else notify("Vehicle unavailable for this account.");
    return true;
  }
  async function load() {
    const n = ++serial.current,
      r = await transport("/api/state", { cache: "no-store" });
    if (!r.ok) throw new Error();
    const next = await r.json();
    if (n !== serial.current) return null;
    if (lastUser.current !== next.me?.id) {
      put([]);
      setPage("Overview");
      setMenu(false);
      filter(null);
    }
    lastUser.current = next.me?.id;
    data(next);
    failed(false);
    return next;
  }
  const refresh = () => load().catch(() => failed(true));
  useEffect(() => {
    load()
      .then((s) => s && deep(s))
      .catch(() => failed(true));
    const id = setInterval(() => {
      if (!document.hidden && !sending.current) refresh();
    }, 15000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    function onhash() {
      if (d) deep(d);
    }
    window.addEventListener("hashchange", onhash);
    return () => removeEventListener("hashchange", onhash);
  }, [d]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.theme = theme;
  }, [theme]);
  async function request(path, body = {}, success = "", opts = {}) {
    if (sending.current) return;
    sending.current = true;
    wait(true);
    say("");
    serial.current++;
    try {
      const r = await transport("/api/" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": d.csrf },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const x = await r.json().catch(() => ({}));
        notify(x.message || "Could not save. Refresh and try again.");
        await load();
        return;
      }
      const next = await load();
      if (!next) return;
      if (opts.auth) {
        put([]);
        setMenu(false);
        filter(null);
        setPage("Overview");
        window.scrollTo(0, 0);
        if (!next.me) {
          remember(null);
          history.replaceState(null, "", location.pathname);
          if (path === "do/password") open("login");
        } else if (
          !deep(next) &&
          intent.current &&
          next.me.role === "Customer" &&
          !next.me.must_change
        ) {
          const pending = intent.current;
          if (pending.ask) {
            remember(null);
            open("ask", pending.ask);
          } else if (!next.vehicles.length) {
            open("vehicle", { preset: pending.kind });
          } else {
            remember(null);
            open("book", pending);
          }
        } else remember(null);
      } else if (opts.afterVehicle && intent.current) {
        open("book", { ...intent.current, vehicle: next.vehicles.at(-1).id });
        remember(null);
      } else if (!opts.keep) {
        put([]);
        remember(null);
        if (opts.go) go(opts.go);
      }
      if (success) notify(success);
    } catch (e) {
      notify("Connection lost. Refresh to check if your change was saved.");
      failed(true);
    } finally {
      sending.current = false;
      wait(false);
    }
  }
  function act(a, ...args) {
    return request("do/" + a, ...args);
  }
  const role = d?.me?.role;
  const ctx = {
    d,
    page,
    menu,
    setMenu,
    vehicle,
    go,
    open,
    close,
    remember,
    theme,
    setTheme,
    notify,
    busy,
    act,
    request,
    refresh,
    service: (j) => d.services.find((s) => s.id === j.service_id),
    admin: role === "Admin",
    lead: ["Admin", "Manager"].includes(role),
    customer: role === "Customer",
    tech: role === "Mechanic",
  };
  const toast =
    msg || error ? (
      <div className="toast" role="status">
        {msg || "Connection interrupted. Retrying…"}
      </div>
    ) : null;
  useEffect(() => {
    const dialog = document.querySelector("dialog");
    if (dialog) dialog.querySelector(".toast")?.remove();
    if (dialog && msg) {
      const el = document.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "alert");
      el.textContent = msg;
      dialog.appendChild(el);
    }
  }, [msg, modal, d?.me?.must_change]);
  return (
    <Context.Provider value={ctx}>
      {!d ? (
        <div className="loading">
          <Logo />
          <p>
            {error
              ? "Unable to connect to the workshop."
              : "Opening your workshop…"}
          </p>
          {error && <Btn onClick={refresh}>Retry</Btn>}
        </div>
      ) : (
        <>
          {!d.me || d.me.must_change ? <Home /> : <Workspace />}
          <Dialog key={modal[0] || "base"} kind={modal[0]} obj={modal[1]} />
        </>
      )}
      {!modal.length && !d?.me?.must_change && toast}
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
