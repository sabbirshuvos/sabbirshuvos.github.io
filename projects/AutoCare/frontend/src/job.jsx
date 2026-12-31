import { calendar } from "./calendar";
import { useState } from "react";
import {
  ArrowRight,
  Download,
  Check,
  Camera,
  QrCode,
  Star,
} from "lucide-react";
import {
  useApp,
  Modal,
  Form,
  Field,
  Btn,
  Status,
  Steps,
  Tag,
  ServiceIcon,
  date,
  money,
  ticket,
  active,
  pretty,
  plus,
} from "./base";
import { invoice } from "./invoice";
async function compress(file) {
  if (!file || file.size > 12000000) throw Error();
  const img = await createImageBitmap(file),
    scale = Math.min(1, 1120 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * scale;
  c.height = img.height * scale;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  img.close();
  const encoded = c.toDataURL("image/jpeg", 0.78).split(",")[1];
  if (encoded.length > 1000000) throw Error();
  return encoded;
}
function Estimate({ j, send }) {
  const { d } = useApp(),
    [qty, set] = useState({}),
    [fee, price] = useState(j.labour);
  const items = d.stock
    .filter((s) => qty[s.id] > 0)
    .map((s) => ({ id: s.id, qty: qty[s.id] }));
  return (
    <Form submit={(a) => send("estimate", { ...a, items })}>
      <h3>Create an estimate</h3>
      <Field
        label="Inspection report"
        type="textarea"
        name="report"
        maxLength="650"
        defaultValue={j.report}
      />
      <Field
        label="Labour (BDT)"
        name="labour"
        min="1"
        max="1000000"
        type="number"
        value={fee}
        onChange={(e) => price(e.target.value)}
      />
      <details open>
        <summary>Request parts</summary>
        {d.stock.map((s) => (
          <div key={s.id} className="spread mini">
            <div>
              {s.name} · {money(s.price)}
              <p>{s.units} available</p>
            </div>
            <input
              aria-label={s.name}
              type="number"
              min={0}
              max={Math.min(20, s.units)}
              value={qty[s.id] ?? 0}
              onChange={(e) => set({ ...qty, [s.id]: e.target.value })}
            />
          </div>
        ))}
      </details>
      <Btn>
        Send estimate ·{" "}
        {money(
          Math.round((fee * (100 - j.pct)) / 100) +
            d.stock.reduce((a, s) => a + s.price * (qty[s.id] || 0), 0),
        )}
      </Btn>
    </Form>
  );
}
export function Events({ rows }) {
  const { open } = useApp();
  return (
    <div>
      {rows.map((e) => (
        <div className="line" key={e.id}>
          <span className="pip" />
          <div className="grow">
            <b>{e.action}</b>
            <p>
              {e.name} · {e.stamp.replace("T", " ")}
            </p>
          </div>
          {e.job_id && (
            <button className="textbtn" onClick={() => open("job", e.job_id)}>
              #{e.job_id}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
export function Job({ id }) {
  const { d, open, act, customer, lead, tech, service, notify } = useApp();
  const j = d.jobs.find((x) => x.id === id);
  const [moveDay, setMove] = useState(plus(d.now, 1));
  const [revise, setRev] = useState(false),
    [qc, setQc] = useState("pass");
  if (!j)
    return (
      <Modal title="Visit unavailable">
        <p>Sign in with the account linked to this visit.</p>
      </Modal>
    );
  const items = d.lines.filter((l) => l.job_id === id),
    pics = d.photos.filter((p) => p.job_id === id),
    s = j.status,
    people = d.people?.filter((x) => x.role === "Mechanic" && x.active);
  const send = (a, b = {}) =>
    act(a, { ...b, id, version: j.version }, "Visit updated", { keep: true });
  return (
    <Modal title={"Visit " + ticket(j)}>
      <div className="stack" key={j.version}>
        <div className="line">
          <ServiceIcon id={j.service_id} />
          <div className="grow">
            <h3>{service(j).title}</h3>
            <p>
              {j.model} · {j.plate}
            </p>
          </div>
          <Status s={s} />
        </div>
        <Steps j={j} />
        <div className="inset grid grid-cols-2 gap-4">
          <div>
            <p>Arrival</p>
            <b>
              {date(j.day_slot)} · {j.arrival}
            </b>
          </div>
          <div>
            <p>Mechanic</p>
            <b>{j.mechanic || "Unassigned"}</b>
          </div>
          <div>
            <p>Customer</p>
            <b>{j.customer}</b>
          </div>
          <div>
            <p>Odometer at booking</p>
            <b>{pretty(j.start_km)} km</b>
          </div>
        </div>
        {[
          [j.concern, "Service notes"],
          [j.report, "Inspection"],
          [j.work_note, "Repair notes"],
          [j.qc_note, "Quality review"],
        ].map(
          ([v, k]) =>
            v && (
              <div key={k}>
                <b>{k}</b>
                <p>{v}</p>
              </div>
            ),
        )}
        {pics.length > 0 && (
          <div className="pair">
            {pics.map((f) => (
              <figure key={f.stage}>
                <img
                  className="rounded-xl"
                  src={
                    d.pages
                      ? f.url
                      : "/api/photo/" + j.id + "/" + f.stage + "?v=" + j.version
                  }
                />
                <figcaption>{f.stage}</figcaption>
              </figure>
            ))}
          </div>
        )}
        <div className="inset stack">
          <div className="spread">
            <span>
              Labour {j.pct > 0 && "· " + j.coupon + " (−" + j.pct + "%)"}
            </span>
            <b>{money(Math.round((j.labour * (100 - j.pct)) / 100))}</b>
          </div>
          {items.map((x) => (
            <div className="spread" key={x.name}>
              <span>
                {x.name} × {x.qty}
              </span>
              <b>{money(x.qty * x.price)}</b>
            </div>
          ))}
          <div className="spread">
            <b>
              {s === "Closed"
                ? "Paid · " + j.method
                : ["Inspection", "Requested"].includes(s)
                  ? "Provisional estimate"
                  : "Total"}
            </b>
            <h2>{money(j.total)}</h2>
          </div>
        </div>
        {lead &&
          ["Requested", "Inspection", "Approved", "Repair"].includes(s) &&
          (people.length ? (
            <Form submit={(a) => send("assign", a)}>
              <Field
                name="mechanic"
                label="Assign mechanic"
                defaultValue={j.mechanic_id || ""}
                options={[
                  ["", "Select a mechanic"],
                  ...people.map((x) => [
                    x.id,
                    x.name +
                      " · " +
                      d.jobs.filter((a) => active(a) && a.mechanic_id === x.id)
                        .length +
                      " open",
                  ]),
                ]}
              />
              <Btn>
                {s === "Requested" ? "Accept & assign" : "Save assignment"}
              </Btn>
            </Form>
          ) : (
            <p>An admin must add a mechanic under Team first.</p>
          ))}
        {tech && ["Inspection", "Repair", "Approved"].includes(s) && (
          <div className="pair">
            {["Before", "After"].map((stage) => (
              <label key={stage} className="btn light cursor-pointer">
                <Camera size={17} />
                {stage} photo
                <input
                  className="sr-only"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={async (e) => {
                    try {
                      send("photo", {
                        stage,
                        data: await compress(e.target.files[0]),
                      });
                    } catch {
                      notify("Choose a valid image under 12 MB.");
                    }
                  }}
                />
              </label>
            ))}
          </div>
        )}
        {tech && s === "Inspection" && <Estimate j={j} send={send} />}
        {customer && s === "Estimate" && (
          <>
            <Btn onClick={() => send("approve")}>
              <Check size={16} />
              Approve {money(j.total)}
            </Btn>
            <Btn kind="light" onClick={() => setRev(!revise)}>
              Request a change
            </Btn>
            {revise && (
              <Form submit={(a) => send("revise", a)}>
                <Field
                  type="textarea"
                  label="What needs to change?"
                  name="reason"
                  maxLength="180"
                />
                <Btn>Send revision request</Btn>
              </Form>
            )}
          </>
        )}
        {tech && s === "Approved" && (
          <Btn onClick={() => send("start")}>Start repair</Btn>
        )}
        {tech && s === "Repair" && (
          <Form submit={(a) => send("finish", a)}>
            <Field
              type="textarea"
              label="Work completed"
              name="note"
              maxLength="500"
            />
            <Btn>Send for quality check</Btn>
          </Form>
        )}
        {lead && s === "Quality" && (
          <Form submit={(a) => send(qc, a)}>
            <Field
              label="Decision"
              name="decision"
              options={[
                ["pass", "Approve for pickup"],
                ["redo", "Return for rework"],
              ]}
              value={qc}
              onChange={(e) => setQc(e.target.value)}
            />
            <Field label="Quality notes" name="note" maxLength="500" />
            <Btn>Save decision</Btn>
          </Form>
        )}
        {customer && s === "Ready" && (
          <Form submit={(a) => send("pay", a)}>
            <Field
              label="Simulated payment · no real charge"
              name="method"
              options={["Demo wallet", "Demo card"]}
            />
            <Btn>Pay {money(j.total)} · Demo</Btn>
          </Form>
        )}
        {s === "Closed" && (
          <Btn
            kind="ink"
            onClick={() =>
              invoice(j, items, service(j), ticket(j)).catch(() =>
                notify("PDF could not be created. Try again."),
              )
            }
          >
            <Download size={16} />
            Download invoice
          </Btn>
        )}
        {j.rating ? (
          <p>
            {"★".repeat(j.rating)} {j.review}
          </p>
        ) : customer && s === "Closed" ? (
          <Form submit={(a) => send("review", a)}>
            <Field
              name="rating"
              label="Rate the visit"
              options={[5, 4, 3, 2, 1].map((n) => [n, "★".repeat(n)])}
            />
            <Field
              name="review"
              maxLength="400"
              optional
              label="Review (optional)"
            />
            <Btn>Submit review</Btn>
          </Form>
        ) : null}
        {customer && s === "Requested" && (
          <details>
            <summary>Reschedule arrival</summary>
            <Form className="mt-3" submit={(a) => send("move", a)}>
              <div className="pair">
                <Field
                  name="date"
                  label="New date"
                  type="date"
                  min={d.now.slice(0, 10)}
                  max={plus(d.now, 90)}
                  value={moveDay}
                  onChange={(e) => setMove(e.target.value)}
                />
                <Field
                  name="time"
                  label="Time in Dhaka"
                  options={[
                    ["", "Select"],
                    ...d.hours.filter(
                      (h) =>
                        moveDay + "T" + h > d.now &&
                        !d.slots.some(
                          (t) =>
                            t.day_slot === moveDay &&
                            t.arrival === h &&
                            t.booked >= 2,
                        ) &&
                        !d.jobs.some(
                          (t) =>
                            t.vehicle_id === j.vehicle_id &&
                            active(t) &&
                            t.day_slot === moveDay &&
                            t.arrival === h,
                        ),
                    ),
                  ]}
                />
              </div>
              <Btn>Change arrival</Btn>
            </Form>
          </details>
        )}
        {customer && active(j) && j.day_slot + "T" + j.arrival > d.now && (
          <Btn kind="light" onClick={() => calendar(j, service(j))}>
            Add to calendar (.ics)
          </Btn>
        )}
        <Btn kind="light" onClick={() => open("qr", { j })}>
          <QrCode size={18} />
          Service pass
        </Btn>
        {!tech && ["Requested", "Inspection", "Estimate"].includes(s) && (
          <button
            className="textbtn"
            onClick={() => {
              if (confirm("Cancel this visit?")) send("cancel");
            }}
          >
            Cancel visit
          </button>
        )}
        <h3>Activity</h3>
        <Events rows={d.events.filter((e) => e.job_id === id)} />
      </div>
    </Modal>
  );
}
