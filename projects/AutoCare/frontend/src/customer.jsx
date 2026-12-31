import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Plus,
  CarFront,
  CalendarDays,
  QrCode,
  ChevronRight,
  Clock,
  ChevronLeft,
  Settings2,
  Gauge,
  Sparkles,
  BellRing,
  Wrench,
  ArrowDownToLine,
} from "lucide-react";
import {
  useApp,
  Btn,
  Panel,
  Head,
  Empty,
  Field,
  Form,
  JobLine,
  ServiceIcon,
  Status,
  Steps,
  Tag,
  pretty,
  money,
  date,
  due,
  active,
  stageNames,
  ticket,
  plus,
} from "./base";
import { Services } from "./public";
export const remind = (v, d) => v.due_date <= plus(d.now, 14) || due(v) <= 500;
export function Reminder({ v }) {
  const { open, d } = useApp(),
    dist = due(v);
  return (
    <div className="line">
      <span className="tile">
        <BellRing size={20} />
      </span>
      <div className="grow">
        <b>{v.model}</b>
        <p>
          {date(v.due_date)} ·{" "}
          {dist >= 0 ? pretty(dist) + " km left" : "Mileage overdue"}
        </p>
      </div>
      <button
        className="icon"
        aria-label="Edit reminder"
        onClick={() => open("vehicle", v)}
      >
        <Settings2 size={18} />
      </button>
    </div>
  );
}
export function Overview() {
  const { d, open, go, service } = useApp(),
    [index, set] = useState(0);
  let v = d.vehicles[index] || d.vehicles[0],
    all = d.jobs.filter((j) => j.vehicle_id === v?.id),
    ongoing = all.filter(active),
    j =
      ongoing.find((j) => ["Estimate", "Ready"].includes(j.status)) ||
      ongoing.find((j) => j.status !== "Requested") ||
      ongoing[0];
  const size = d.vehicles.length,
    book = () => open("book", { vehicle: v?.id });
  return (
    <>
      <Head
        title={"Welcome back, " + d.me.name.split(" ")[0]}
        sub="Here’s what’s happening in your garage."
      >
        <Btn onClick={book}>
          <Plus size={18} />
          Book a service
        </Btn>
      </Head>
      {d.tickets.some((t) => t.reply && !t.acknowledged) && (
        <button className="replyBanner spread" onClick={() => go("Support")}>
          <b>The workshop replied to your question</b>
          <ArrowRight size={18} />
        </button>
      )}
      <div className="featuregrid">
        <div className="vehicleHero night">
          <img
            src={v?.kind === "Bike" ? "./bike.webp" : "./coupe.webp"}
            alt=""
            key={v?.id}
          />
          <div className="heroCopy">
            <div className="over">
              <i />
              {v ? "My garage" : "Get started"}
            </div>
            <h2>{v?.model || "Your first vehicle"}</h2>
            <p>
              {v
                ? v.model_year + "   /   " + v.plate
                : "Add a car or bike to track service visits."}
            </p>
            {v ? (
              <>
                <div className="odo">
                  <Gauge size={18} />
                  {pretty(v.km)} km
                </div>
                <button onClick={() => go("Garage")} className="smallLink">
                  Vehicle details <ArrowUpRight size={16} />
                </button>
              </>
            ) : (
              <Btn onClick={() => open("vehicle")}>
                <Plus size={17} />
                Add vehicle
              </Btn>
            )}
          </div>
          {size > 1 && (
            <div className="swap">
              <button
                aria-label="Previous vehicle"
                onClick={() => set((index + size - 1) % size)}
              >
                <ChevronLeft size={17} />
              </button>
              <span>
                {index + 1} / {size}
              </span>
              <button
                aria-label="Next vehicle"
                onClick={() => set((index + 1) % size)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
          )}
        </div>
        <Panel title="Quick actions" className="quick">
          {[
            [CalendarDays, "Book a visit", book],
            [
              Sparkles,
              "AutoCare AI",
              () => open("assist", { vehicle: v?.id, kind: v?.kind }),
            ],
            [
              QrCode,
              "Vehicle passport",
              () => (v ? open("qr", { v }) : open("vehicle")),
            ],
            [Plus, "Add vehicle", () => open("vehicle")],
          ].map(([I, t, fn]) => (
            <button className="line" key={t} onClick={fn}>
              <I size={19} />
              <b className="grow text-left">{t}</b>
              <ChevronRight size={16} />
            </button>
          ))}
        </Panel>
      </div>
      <div className="featuregrid">
        <Panel
          title="Active service"
          action={
            <button className="textbtn" onClick={() => go("Bookings")}>
              View all <ArrowRight size={14} />
            </button>
          }
        >
          {j ? (
            <>
              <div className="line plain">
                <ServiceIcon id={j.service_id} />
                <div className="grow">
                  <h3>{service(j).title}</h3>
                  <p>
                    {ticket(j)} · {date(j.day_slot)}
                  </p>
                </div>
                <Status s={j.status} />
              </div>
              <Steps j={j} />
              <div className="spread mt-5">
                <p>
                  {j.mechanic
                    ? "Mechanic · " + j.mechanic
                    : "Waiting for assignment"}
                </p>
                <Btn kind="light" onClick={() => open("job", j.id)}>
                  {j.status === "Estimate"
                    ? "Review quote"
                    : j.status === "Ready"
                      ? "Demo payment"
                      : "Track service"}{" "}
                  <ArrowUpRight size={15} />
                </Btn>
              </div>
            </>
          ) : (
            <Empty>No active visits for this vehicle.</Empty>
          )}
        </Panel>
        <Panel
          title="Maintenance"
          action={
            <button
              className="icon"
              aria-label="Edit reminder"
              onClick={() => open("vehicle", v)}
            >
              <Settings2 size={18} />
            </button>
          }
        >
          {v ? (
            <>
              <div className="kicker mt-5">
                {remind(v, d) ? "Service due soon" : "Next service"}
              </div>
              <h2 className="mt-2">{date(v.due_date)}</h2>
              <p>or at {pretty(v.due_km)} km</p>
              <progress
                max={Math.max(1, v.due_km)}
                value={Math.min(v.km, v.due_km)}
              />
              <p>
                {due(v) > 0
                  ? pretty(due(v)) + " km remaining"
                  : "Mileage target reached"}
              </p>
            </>
          ) : (
            <Empty>Add a vehicle to set reminders.</Empty>
          )}
        </Panel>
      </div>
      <Panel
        title="Recent history"
        action={
          <button className="textbtn" onClick={() => go("History")}>
            All history <ArrowRight size={15} />
          </button>
        }
      >
        {all.some((x) => x.paid_on) ? (
          all
            .filter((x) => x.paid_on)
            .sort((a, b) => b.paid_on.localeCompare(a.paid_on))
            .slice(0, 3)
            .map((j) => <JobLine key={j.id} j={j} />)
        ) : (
          <Empty>Completed visits will appear here.</Empty>
        )}
      </Panel>
    </>
  );
}
export function Garage({ filter }) {
  const { d, open, go } = useApp();
  return (
    <>
      <Head
        title="My garage"
        sub="Manage vehicles, reminders and service passports."
      >
        <Btn onClick={() => open("vehicle")}>
          <Plus size={17} />
          Add vehicle
        </Btn>
      </Head>
      {filter && (
        <button className="textbtn" onClick={() => go("Garage")}>
          Show all vehicles
        </button>
      )}
      {d.vehicles
        .filter((x) => !filter || x.id === filter)
        .map((v) => (
          <Panel key={v.id}>
            <div className="featuregrid mb-4">
              <img
                className="rounded-xl"
                src={v.kind === "Car" ? "./coupe.webp" : "./bike.webp"}
                alt="Illustrative vehicle"
              />
              <div className="stack">
                <h2>{v.model}</h2>
                <p>
                  {v.kind} · {v.model_year} · {v.plate}
                  <br />
                  {pretty(v.km)} km
                </p>
                <Btn kind="light" onClick={() => open("qr", { v })}>
                  <QrCode size={17} />
                  Vehicle passport
                </Btn>
                <Btn onClick={() => open("book", { vehicle: v.id })}>
                  Book a service
                </Btn>
              </div>
            </div>
            <Reminder v={v} />
            {d.jobs
              .filter((j) => j.vehicle_id === v.id)
              .map((j) => (
                <JobLine key={j.id} j={j} />
              ))}
          </Panel>
        ))}
      {!d.vehicles.length && <Empty>Add your vehicle to get started.</Empty>}
    </>
  );
}
export function Catalogue() {
  const [kind, set] = useState("Car");
  return <Services {...{ kind, set }} />;
}
export function List({ history }) {
  const { d, service, open, customer } = useApp(),
    [q, search] = useState(""),
    [status, pick] = useState("");
  const rows = d.jobs
    .filter(
      (j) =>
        (history ? !active(j) : active(j)) &&
        (!status || status === j.status) &&
        [
          j.model,
          j.plate,
          j.customer,
          j.mechanic,
          service(j).title,
          ticket(j),
          j.day_slot,
        ]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      history
        ? (b.paid_on || "").localeCompare(a.paid_on || "")
        : (a.day_slot + a.arrival).localeCompare(b.day_slot + b.arrival),
    );
  return (
    <>
      <Head
        title={
          history ? "Service history" : customer ? "My bookings" : "Work orders"
        }
        sub={
          history
            ? "Open a completed visit to download the invoice."
            : "All arrival times are in Dhaka time."
        }
      >
        {customer && (
          <Btn onClick={() => open("book")}>
            <Plus size={17} />
            Book a service
          </Btn>
        )}
      </Head>
      <Panel>
        <div className="pair mb-5">
          <input
            type="search"
            aria-label="Search visits"
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder="Search vehicle, date or visit…"
          />
          <select
            aria-label="Filter visits"
            value={status}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">All statuses</option>
            {Object.entries(stageNames)
              .filter(([k]) => active({ status: k }) !== history)
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
        </div>
        {rows.map((j) => (
          <JobLine key={j.id} j={j} />
        ))}
        {!rows.length && <Empty>No matching visits.</Empty>}
      </Panel>
    </>
  );
}
export function Support() {
  const { d, act, customer, lead, open } = useApp();
  const staff =
    d.people?.filter((m) => m.active && m.role === "Mechanic") || [];
  return (
    <>
      <Head
        title="Workshop inbox"
        sub={
          customer
            ? "Read replies here or ask about a visit."
            : "Review questions and respond to the customer."
        }
      >
        {customer && (
          <Btn onClick={() => open("assist")}>
            <Sparkles size={17} /> AutoCare AI
          </Btn>
        )}
      </Head>
      {customer && (
        <Panel>
          <details>
            <summary>New support ticket</summary>
            <Form
              className="mt-4"
              key={d.tickets.length}
              submit={(a) => act("ticket", a, "Ticket sent")}
            >
              <Field
                name="issue"
                label="How can we help?"
                type="textarea"
                maxLength={500}
              />
              <Btn>Send to workshop</Btn>
            </Form>
          </details>
        </Panel>
      )}
      {d.tickets.map((t) => {
        const svc = d.services.find((s) => s.id === t.suggested_service);
        return (
          <Panel
            key={t.id}
            title={
              "#" +
              t.id +
              " · " +
              (t.vehicle_kind || "Support") +
              " · " +
              t.name
            }
            action={
              <Tag tone={t.reply ? "green" : ""}>
                {t.reply ? "Answered" : t.assigned_name ? "Assigned" : "Open"}
              </Tag>
            }
          >
            <div className="stack">
              <div>
                <p>
                  {t.stamp.replace("T", " ")}{" "}
                  {t.assigned_name && " · " + t.assigned_name}
                </p>
                <b>{t.issue}</b>
              </div>
              {t.reply ? (
                <div className="inset stack">
                  <div>
                    <b>{t.author_name || "Workshop"}</b>
                    <p>{t.reply}</p>
                  </div>
                  {svc && (
                    <div className="spread wrap">
                      <b>
                        {svc.title} · {money(svc[t.vehicle_kind.toLowerCase()])}
                      </b>
                      {customer && (
                        <Btn
                          onClick={() =>
                            open("book", {
                              kind: t.vehicle_kind,
                              service: svc.id,
                              concern: t.issue,
                            })
                          }
                        >
                          Review booking <ArrowRight size={16} />
                        </Btn>
                      )}
                    </div>
                  )}
                  {customer && !t.acknowledged && (
                    <button
                      className="textbtn"
                      onClick={() =>
                        act("readReply", { id: t.id }, "Marked as read")
                      }
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              ) : customer ? (
                <p>Waiting for the workshop. Check back here for a reply.</p>
              ) : (
                <>
                  {lead && t.vehicle_kind && staff.length > 0 && (
                    <Form
                      submit={(a) =>
                        act("route", { ...a, id: t.id }, "Question assigned")
                      }
                    >
                      <Field
                        label="Assign this question"
                        name="mechanic"
                        defaultValue={t.assigned_id || ""}
                        options={[
                          ["", "Choose a mechanic"],
                          ...staff.map((m) => [m.id, m.name]),
                        ]}
                      />
                      <Btn kind="light">Assign question</Btn>
                    </Form>
                  )}
                  <Form
                    submit={(a) =>
                      act("reply", { ...a, id: t.id }, "Reply sent")
                    }
                  >
                    <Field
                      name="reply"
                      type="textarea"
                      label="Workshop reply"
                      maxLength={500}
                    />
                    {t.vehicle_kind && (
                      <Field
                        optional
                        name="service"
                        label="Optional recommendation"
                        options={[
                          ["", "No service recommendation"],
                          ...d.services.map((s) => [s.id, s.title]),
                        ]}
                      />
                    )}
                    <Btn>Send reply</Btn>
                  </Form>
                </>
              )}
            </div>
          </Panel>
        );
      })}
      {!d.tickets.length && <Empty>No questions here yet.</Empty>}
    </>
  );
}
