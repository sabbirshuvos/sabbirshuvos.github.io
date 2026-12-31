import { useState, useEffect, useRef } from "react";
import Chart from "chart.js/auto";
import {
  Plus,
  Download,
  ArrowUpRight,
  Clock,
  ArrowRight,
  ChevronRight,
  AlertTriangle,
  UserRound,
  Boxes,
  Wallet,
  ClipboardCheck,
  CalendarDays,
  Wrench,
} from "lucide-react";
import {
  useApp,
  Form,
  Field,
  Btn,
  Head,
  Panel,
  Modal,
  Empty,
  Tag,
  JobLine,
  Status,
  active,
  stageNames,
  money,
  pretty,
  plus,
  date,
  ticket,
} from "./base";
const total = (xs) => xs.reduce((a, b) => a + b, 0);
function Metrics({ items }) {
  return (
    <div className="metrics">
      {items.map(([I, name, n, fn]) => (
        <button className="panel" key={name} onClick={fn}>
          <div className="spread">
            <span className="tile">
              <I size={20} />
            </span>
            <ArrowUpRight size={17} />
          </div>
          <h2>{n}</h2>
          <p>{name}</p>
        </button>
      ))}
    </div>
  );
}
function Graph({ labels, values }) {
  const ref = useRef();
  useEffect(() => {
    const c = new Chart(ref.current, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Revenue (BDT)",
            data: values,
            backgroundColor: "#bcf752",
            borderRadius: 6,
            maxBarThickness: 42,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { color: "#8b909d" },
            grid: { color: "#8882" },
          },
          x: { grid: { display: false }, ticks: { color: "#8b909d" } },
        },
      },
    });
    return () => c.destroy();
  }, [JSON.stringify([labels, values])]);
  return (
    <div style={{ height: 210 }}>
      <canvas ref={ref} aria-label="Revenue history" />
    </div>
  );
}
function ChartArea({ jobs }) {
  const { d } = useApp(),
    m = d.now.slice(0, 7);
  let months = Array.from({ length: 6 }, (_, i) => {
    const dt = new Date(m + "-01");
    dt.setUTCMonth(dt.getUTCMonth() + i - 5);
    return dt.toISOString().slice(0, 7);
  });
  const series = months.map((a) =>
    total(jobs.filter((j) => j.paid_on?.startsWith(a)).map((j) => j.total)),
  );
  return (
    <Panel title="Revenue · 6 months" action={<Tag tone="gray">BDT</Tag>}>
      <Graph
        labels={months.map((m) =>
          new Date(m + "-15").toLocaleString("en", { month: "short" }),
        )}
        values={series}
      />
    </Panel>
  );
}
function Shift() {
  const { d, act } = useApp(),
    on = d.shifts.find((s) => s.user_id === d.me.id && !s.ended);
  return (
    <Btn
      kind="ink"
      onClick={() => act("shift", {}, on ? "Clocked out" : "Clocked in")}
    >
      <Clock size={17} />
      {on ? "Clock out" : "Clock in"}
    </Btn>
  );
}
export function Staff() {
  const { d, go, lead, open } = useApp(),
    today = d.now.slice(0, 10),
    list = d.jobs
      .filter(active)
      .sort((a, b) =>
        (a.day_slot + a.arrival).localeCompare(b.day_slot + b.arrival),
      );
  const low = d.stock.filter((s) => s.units <= s.reorder_at);
  const revenue = total(
    d.jobs
      .filter((j) => j.paid_on?.startsWith(today.slice(0, 7)))
      .map((j) => j.total),
  );
  return (
    <>
      <Head
        title={lead ? "Workshop overview" : "My workbench"}
        sub={date(today) + " · " + d.me.name}
      >
        <Shift />
      </Head>
      <Metrics
        items={[
          [Wrench, "Open visits", list.length, () => go("Bookings")],
          [
            CalendarDays,
            "Arrivals today",
            list.filter((j) => j.day_slot === today).length,
            () => go("Bookings"),
          ],
          [Boxes, "Low stock", low.length, () => go("Inventory")],
          lead
            ? [Wallet, "This month", money(revenue), () => go("Reports")]
            : [
                ClipboardCheck,
                "Completed",
                d.jobs.filter((j) => j.paid_on).length,
                () => go("History"),
              ],
        ]}
      />
      <div className="featuregrid">
        {lead ? (
          <ChartArea jobs={d.jobs} />
        ) : (
          <Panel title="Assigned to you">
            {list.map((j) => (
              <JobLine key={j.id} j={j} />
            ))}
            {!list.length && <Empty>No open assignments.</Empty>}
          </Panel>
        )}
        <Panel title="Needs attention">
          {list
            .filter((j) =>
              lead
                ? ["Requested", "Quality"].includes(j.status)
                : ["Inspection", "Approved", "Repair"].includes(j.status),
            )
            .slice(0, 4)
            .map((j) => (
              <button
                key={j.id}
                className="line"
                onClick={() => open("job", j.id)}
              >
                <div className="grow text-left">
                  <b>{j.model}</b>
                  <p>
                    {ticket(j)} · {stageNames[j.status]}
                  </p>
                </div>
                <ChevronRight size={18} />
              </button>
            ))}
          {low.length > 0 && (
            <button className="line textbtn" onClick={() => go("Inventory")}>
              <AlertTriangle size={18} />
              {low.length} parts near reorder level
            </button>
          )}
          {low.length === 0 &&
            !list.some((j) =>
              (lead
                ? ["Requested", "Quality"]
                : ["Inspection", "Approved", "Repair"]
              ).includes(j.status),
            ) && <Empty>All caught up.</Empty>}
        </Panel>
      </div>
      {lead && (
        <Panel
          title="Arrival schedule"
          action={
            <button className="textbtn" onClick={() => go("Bookings")}>
              All visits <ArrowRight size={15} />
            </button>
          }
        >
          {list.slice(0, 8).map((j) => (
            <JobLine key={j.id} j={j} />
          ))}
          {!list.length && <Empty>No active visits.</Empty>}
        </Panel>
      )}
    </>
  );
}
export function Inventory() {
  const { d, act, lead, open } = useApp();
  return (
    <>
      <Head
        title="Parts inventory"
        sub="Quantities are deducted when the customer approves a quote."
      >
        {lead && (
          <Btn onClick={() => open("stock")}>
            <Plus size={17} />
            New part
          </Btn>
        )}
      </Head>
      <Panel>
        {[...d.stock]
          .sort((a, b) => a.units - a.reorder_at - b.units + b.reorder_at)
          .map((s) => (
            <div key={s.id} className="line wrap">
              <div className="grow">
                <b>{s.name}</b>
                <p>
                  {money(s.price)} each · Reorder at {s.reorder_at}
                </p>
              </div>
              <Tag tone={s.units <= s.reorder_at ? "" : "green"}>
                {s.units} left {s.units <= s.reorder_at ? " · Low" : ""}
              </Tag>
              {lead && (
                <Form
                  className="restock"
                  key={s.units}
                  submit={(a) =>
                    act("restock", { ...a, id: s.id }, "Stock received")
                  }
                >
                  <input
                    aria-label={"Quantity for " + s.name}
                    type="number"
                    required
                    name="qty"
                    min="1"
                    max={100000}
                    placeholder="Qty"
                  />
                  <Btn kind="light">Receive</Btn>
                </Form>
              )}
            </div>
          ))}
        {!d.stock.length && (
          <Empty>Add parts to let mechanics include them in estimates.</Empty>
        )}
      </Panel>
    </>
  );
}
export function People({ customers }) {
  const { d, admin, open, act } = useApp(),
    [q, search] = useState("");
  const rows = d.people.filter(
    (a) =>
      (a.role === "Customer") === customers &&
      (a.name + " " + a.email + " " + a.role)
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <Head title={customers ? "Customers" : "Team"}>
        {admin && !customers && (
          <Btn onClick={() => open("staff")}>
            <Plus size={17} />
            Add staff
          </Btn>
        )}
      </Head>
      <Panel>
        <input
          type="search"
          aria-label="Search accounts"
          placeholder="Search name, email or role…"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        {rows.map((a) => (
          <div className="line wrap" key={a.id}>
            <span className="tile">
              <UserRound size={18} />
            </span>
            <div className="grow">
              <b>{a.name}</b>
              <p>{a.email}</p>
            </div>
            {a.role === "Mechanic" && (
              <p>
                {
                  d.jobs.filter((j) => j.mechanic_id === a.id && active(j))
                    .length
                }{" "}
                open
              </p>
            )}
            <Tag tone={a.active ? "green" : "gray"}>
              {a.active ? a.role : "Suspended"}
            </Tag>
            {admin && a.role !== "Admin" && (
              <Btn
                kind="light"
                onClick={() => {
                  if (
                    confirm((a.active ? "Suspend " : "Restore ") + a.name + "?")
                  )
                    act("access", { id: a.id }, "Access updated");
                }}
              >
                {a.active ? "Suspend" : "Restore"}
              </Btn>
            )}
          </div>
        ))}
        {!rows.length && <Empty>No matching accounts.</Empty>}
      </Panel>
    </>
  );
}
export function Attendance() {
  const { d } = useApp();
  return (
    <>
      <Head title="Attendance" sub="Local time · Dhaka">
        <Shift />
      </Head>
      <Panel>
        {d.shifts.map((s) => (
          <div className="line wrap" key={s.id}>
            <div className="grow">
              <b>{s.name}</b>
              <p>{s.started.replace("T", " ")}</p>
            </div>
            <Tag tone={s.ended ? "gray" : "green"}>
              {s.ended ? "Out · " + s.ended.replace("T", " ") : "On shift"}
            </Tag>
          </div>
        ))}
        {!d.shifts.length && <Empty>Clock in to start your first shift.</Empty>}
      </Panel>
    </>
  );
}
export function Offers() {
  const { d, act } = useApp();
  return (
    <>
      <Head
        title="Offers"
        sub="Discounts apply to labour only. Existing bookings keep their original rate."
      />
      <Panel title="Create a coupon">
        <Form
          key={d.coupons.length}
          submit={(a) => act("coupon", a, "Offer created")}
        >
          <div className="pair">
            <Field label="Code" name="code" maxLength="22" />
            <Field
              label="Discount (%)"
              name="pct"
              type="number"
              min="1"
              max="90"
            />
          </div>
          <Btn>Create offer</Btn>
        </Form>
      </Panel>
      <Panel>
        {d.coupons.map((c) => (
          <div key={c.code} className="spread line">
            <b>
              {c.code} · {c.pct}%
            </b>
            <Btn
              kind="light"
              onClick={() => act("toggle", { code: c.code }, "Offer updated")}
            >
              {c.active ? "Disable" : "Enable"}
            </Btn>
          </div>
        ))}
        {!d.coupons.length && <Empty>No offers yet.</Empty>}
      </Panel>
    </>
  );
}
export function StaffModal({ type }) {
  const { d, act } = useApp(),
    [kind, set] = useState("Expense");
  return (
    <Modal
      title={
        {
          staff: "New staff member",
          stock: "New part",
          expense: "Record spending",
        }[type]
      }
    >
      <Form submit={(a) => act(type, a, "Saved")}>
        {type === "staff" ? (
          <>
            <Field name="name" label="Full name" maxLength="75" />
            {!d.pages && <Field name="email" type="email" label="Email" />}
            <Field
              name="role"
              label="Access"
              options={["Mechanic", "Manager"]}
            />
            {d.pages ? (
              <p>Use a sample name. This adds a local demo profile only.</p>
            ) : (
              <>
                <Field
                  label="Temporary password (10+ characters)"
                  type="password"
                  name="password"
                  minLength={10}
                  autoComplete="new-password"
                />
                <p>Share privately. They must change it at first sign-in.</p>
              </>
            )}
          </>
        ) : type === "stock" ? (
          <>
            <Field name="name" label="Part name" maxLength="60" />
            <div className="pair">
              {[
                ["units", "Initial quantity"],
                ["threshold", "Reorder level"],
                ["cost", "Unit cost (BDT)"],
                ["price", "Sale price (BDT)"],
              ].map(([name, label]) => (
                <Field
                  key={name}
                  name={name}
                  label={label}
                  type="number"
                  min={name === "price" ? 1 : 0}
                />
              ))}
            </div>
          </>
        ) : (
          <>
            <Field
              name="kind"
              label="Type"
              options={["Expense", "Salary"]}
              value={kind}
              onChange={(e) => set(e.target.value)}
            />
            {kind === "Salary" && (
              <Field
                name="id"
                label="Employee"
                options={d.people
                  .filter((x) => x.role !== "Customer")
                  .map((x) => [x.id, x.name])}
              />
            )}
            <Field name="amount" label="Amount (BDT)" type="number" min="1" />
            <Field name="note" label="Details" maxLength="130" />
            <p>For reports only. This does not move money.</p>
          </>
        )}
        <Btn>Save</Btn>
      </Form>
    </Modal>
  );
}
export function Reports() {
  const { d, open, admin } = useApp(),
    [when, set] = useState("month"),
    [day, pick] = useState(d.now.slice(0, 10));
  let prefix = day.slice(0, { day: 10, month: 7, year: 4, all: 0 }[when]);
  let paid = d.jobs.filter((j) => j.paid_on?.startsWith(prefix)),
    expenses = d.ledger.filter((l) => l.paid_on.startsWith(prefix));
  let revenue = total(paid.map((j) => j.total)),
    cost = total(
      d.lines
        .filter((l) => paid.some((j) => j.id === l.job_id))
        .map((l) => l.qty * l.cost),
    ),
    other = total(expenses.map((l) => l.amount));
  function csv() {
    const data = [
      [
        "Period",
        "Visits",
        "Revenue",
        "Parts",
        "Expenses incl. salaries",
        "Net BDT",
      ],
      [
        prefix || "All",
        paid.length,
        revenue,
        cost,
        other,
        revenue - cost - other,
      ],
    ];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([data.map((r) => r.join(",")).join("\r\n")], {
        type: "text/csv",
      }),
    );
    a.download = "AutoCare-" + (prefix || "all") + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  return (
    <>
      <Head
        title="Financial reports"
        sub="Based on simulated payments, used parts and recorded spending."
      >
        <Btn kind="light" onClick={csv}>
          <Download size={17} />
          Export CSV
        </Btn>
        {admin && (
          <Btn onClick={() => open("expense")}>
            <Plus size={17} />
            Spending
          </Btn>
        )}
      </Head>
      <Panel>
        <div className="pair mb-5">
          <Field
            label="Period"
            name="period"
            value={when}
            onChange={(e) => set(e.target.value)}
            options={["day", "month", "year", "all"]}
          />
          <Field
            label="Date within period"
            name="date"
            disabled={when === "all"}
            type="date"
            value={day}
            onChange={(e) => pick(e.target.value)}
          />
        </div>
        <div className="metrics">
          {[
            ["Revenue", revenue],
            ["Parts used", cost],
            ["Expenses & salaries", other],
            ["Net result", revenue - cost - other],
          ].map(([x, n]) => (
            <div key={x} className="inset">
              <p>{x}</p>
              <h3>{money(n)}</h3>
            </div>
          ))}
        </div>
      </Panel>
      <ChartArea jobs={d.jobs} />
      <Panel title={"Paid visits · " + paid.length}>
        {paid.map((j) => (
          <JobLine j={j} key={j.id} />
        ))}
        {!paid.length && <Empty>No payments in this period.</Empty>}
      </Panel>
      <Panel title="Spending">
        {expenses.map((x) => (
          <div className="line spread" key={x.id}>
            <div>
              <b>
                {x.kind} · {x.name || x.note}
              </b>
              <p>
                {x.paid_on} {x.name && x.note}
              </p>
            </div>
            <b>{money(x.amount)}</b>
          </div>
        ))}
        {!expenses.length && <Empty>No spending recorded.</Empty>}
      </Panel>
    </>
  );
}
