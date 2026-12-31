import { useContext, createContext, useState, useEffect, useRef } from "react";
import {
  Droplets,
  Disc3,
  CircleGauge,
  ScanLine,
  BatteryCharging,
  Sparkles,
  Thermometer,
  ClipboardCheck,
  ArrowUpRight,
  X,
  ChevronRight,
  CarFront,
  Bike,
  Check,
} from "lucide-react";
export const Context = createContext(null),
  useApp = () => useContext(Context);
export const roles = ["Customer", "Mechanic", "Manager", "Admin"];
export const icons = [
  null,
  Droplets,
  Disc3,
  CircleGauge,
  ScanLine,
  BatteryCharging,
  Sparkles,
  Thermometer,
  ClipboardCheck,
];
export const money = (n) => "৳" + Number(n).toLocaleString("en-US"),
  pretty = (n) => Number(n).toLocaleString("en-US");
export const date = (d) =>
  new Date(d.slice(0, 10) + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const plus = (d, n) =>
  new Date(Date.parse(d.slice(0, 10)) + n * 86400000)
    .toISOString()
    .slice(0, 10);
export const ticket = (j) => "AC-" + String(j.id).padStart(4, "0");
export const active = (j) => !["Closed", "Cancelled"].includes(j.status);
export const stages = [
  "Requested",
  "Inspection",
  "Estimate",
  "Approved",
  "Repair",
  "Quality",
  "Ready",
  "Closed",
];
export const stageNames = {
  Requested: "Requested",
  Inspection: "Inspection",
  Estimate: "Quote ready",
  Approved: "Approved",
  Repair: "In service",
  Quality: "Quality check",
  Ready: "Ready to collect",
  Closed: "Completed",
  Cancelled: "Cancelled",
};
export const due = (v) => v.due_km - v.km;
export function Logo() {
  return (
    <span className="brand">
      <img src="./logo.svg" alt="" />
      AutoCare
    </span>
  );
}
export function ServiceIcon({ id }) {
  let I = icons[id];
  return (
    <span className="tile">
      <I size={23} />
    </span>
  );
}
export function Form({ children, submit, className = "" }) {
  const { busy } = useApp();
  return (
    <form
      className={"form " + className}
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) submit(Object.fromEntries(new FormData(e.target)));
      }}
    >
      {children}
    </form>
  );
}
export function Field({
  label,
  name,
  type = "text",
  options,
  optional,
  ...rest
}) {
  const props = { name, required: !optional, ...rest };
  return (
    <label className="field">
      <span>{label}</span>
      {options ? (
        <select {...props}>
          {options.map((x) =>
            Array.isArray(x) ? (
              <option key={x[0]} value={x[0]}>
                {x[1]}
              </option>
            ) : (
              <option key={x} value={x}>
                {x}
              </option>
            ),
          )}
        </select>
      ) : type === "textarea" ? (
        <textarea rows={3} {...props} />
      ) : (
        <input type={type} {...props} />
      )}
    </label>
  );
}
export function Btn({ children, kind = "", ...props }) {
  const { busy } = useApp();
  return (
    <button className={"btn " + kind} disabled={busy} {...props}>
      {children}
    </button>
  );
}
export function Empty({ children = "Nothing here yet." }) {
  return <p className="empty">{children}</p>;
}
export function Tag({ children, tone = "" }) {
  return <span className={"tag " + tone}>{children}</span>;
}
export function Status({ s }) {
  return (
    <Tag
      tone={
        ["Closed", "Approved", "Ready"].includes(s)
          ? "green"
          : s === "Cancelled"
            ? "gray"
            : s === "Requested"
              ? "blue"
              : ""
      }
    >
      <i />
      {stageNames[s]}
    </Tag>
  );
}
export function Head({ title, sub, children }) {
  return (
    <div className="spread heading">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="flex gap-2 flex-wrap">{children}</div>
    </div>
  );
}
export function Panel({ title, action, children, className = "" }) {
  return (
    <section className={"panel " + className}>
      {title && (
        <div className="spread mb-4">
          <h3>{title}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function Modal({ title, children, locked = false, className = "" }) {
  const { close } = useApp(),
    ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      className={className}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
    >
      <div className="spread mb-5">
        <h2>{title}</h2>
        {!locked && (
          <button aria-label="Close" onClick={close} className="icon">
            <X size={19} />
          </button>
        )}
      </div>
      {children}
    </dialog>
  );
}
export function JobLine({ j }) {
  const { service, open, customer } = useApp();
  return (
    <button className="line jobline" onClick={() => open("job", j.id)}>
      <ServiceIcon id={j.service_id} />
      <div className="grow text-left">
        <b>{service(j).title}</b>
        <p>
          {j.model} · {ticket(j)}
        </p>
      </div>
      <div className="when">
        {date(j.day_slot)}
        <p>
          {j.arrival} ·{" "}
          {customer ? j.mechanic || "Awaiting assignment" : j.customer}
        </p>
      </div>
      <b className="price">{money(j.total)}</b>
      <Status s={j.status} />
      <ChevronRight size={17} />
    </button>
  );
}
export function Steps({ j }) {
  let n = stages.indexOf(j.status);
  return n < 0 ? null : (
    <div className="steps">
      {["Booked", "Inspect", "Quote", "Repair", "Quality", "Pickup"].map(
        (x, i) => {
          let t = [0, 1, 2, 4, 5, 6][i];
          return (
            <div key={x} className={n > t ? "past" : n === t ? "present" : ""}>
              <div>{n > t ? <Check size={13} strokeWidth={3} /> : i + 1}</div>
              <span>{x}</span>
            </div>
          );
        },
      )}
    </div>
  );
}
export function RideSelect({ kind, set }) {
  return (
    <div className="switch">
      {["Car", "Bike"].map((k, i) => (
        <button
          type="button"
          className={k === kind ? "chosen" : ""}
          key={k}
          onClick={() => set(k)}
        >
          {i ? <Bike size={17} /> : <CarFront size={17} />}
          {k}
        </button>
      ))}
    </div>
  );
}
