import { useState } from "react";
import {
  Sparkles,
  ArrowRight,
  CalendarPlus,
  Plus,
  QrCode,
  Check,
  CarFront,
} from "lucide-react";
import {
  Field,
  Form,
  Btn,
  Panel,
  Modal,
  RideSelect,
  ServiceIcon,
  money,
  pretty,
  date,
  plus,
  useApp,
  Empty,
} from "./base";

import { QRCodeSVG } from "qrcode.react";

export function Vehicle({ v, preset }) {
  const { d, act, open } = useApp(),
    today = d.now.slice(0, 10),
    [kind, set] = useState(v?.kind || preset || "Car");
  return (
    <Modal title={v ? "Maintenance reminder" : "Add a vehicle"}>
      <Form
        submit={(a) =>
          act(
            v ? "mileage" : "vehicle",
            { ...a, id: v?.id, kind },
            v ? "Reminder updated" : "Vehicle added",
            { afterVehicle: !v },
          )
        }
      >
        {v ? (
          <h3>
            {v.model} · {v.plate}
          </h3>
        ) : (
          <>
            <RideSelect kind={kind} set={set} />
            <Field
              label="Make & model"
              name="model"
              maxLength={65}
              placeholder={kind === "Car" ? "Toyota Corolla" : "Yamaha R15"}
            />
            <div className="pair">
              <Field
                label="Model year"
                name="year"
                type="number"
                min="1900"
                max={Number(today.slice(0, 4)) + 1}
                defaultValue={today.slice(0, 4)}
              />
              <Field
                label="Registration"
                name="plate"
                maxLength="30"
                placeholder="Dhaka 12-3456"
              />
            </div>
          </>
        )}
        <div className="pair">
          <Field
            name="km"
            label="Odometer (km)"
            type="number"
            min="0"
            max="3000000"
            defaultValue={v?.km}
          />
          <Field
            name="due"
            label="Next service (km)"
            type="number"
            min="0"
            max="3100000"
            defaultValue={v?.due_km}
          />
        </div>
        <Field
          label="Next service date"
          name="date"
          type="date"
          defaultValue={v?.due_date || plus(today, 180)}
        />
        <p>
          Use the date and mileage in your service plan. You’ll see a reminder
          within 14 days or 500 km.
        </p>
        <Btn>{v ? "Save reminder" : "Add to garage"}</Btn>
      </Form>
    </Modal>
  );
}
export function Code({ j, v }) {
  const { d } = useApp();
  const url =
    location.origin +
    location.pathname +
    "#" +
    (v ? "vehicle-" + v.id : "visit-" + j.id);
  return (
    <Modal title={v ? "Vehicle passport" : "Service pass"}>
      <div className="text-center stack">
        <h3>{v ? v.model : j.model}</h3>
        <div className="mx-auto w-fit bg-white p-4 rounded-xl">
          <QRCodeSVG size={190} value={url} />
        </div>
        <p>
          {d.pages ? (
            "Demo data stays in this browser. This link refers to a sample ID on other devices."
          ) : (
            <>
              Scan to open this {v ? "vehicle’s history" : "visit"} with an
              authorized account. No private details are stored in the code.
            </>
          )}
        </p>
        {["localhost", "127.0.0.1"].includes(location.hostname) && (
          <p>
            The local link only works on this computer. Use the hosted address
            for a phone.
          </p>
        )}
        <a
          className="textbtn"
          href={url}
          onClick={() =>
            location.hash === new URL(url).hash && location.reload()
          }
        >
          Open secure link ↗
        </a>
      </div>
    </Modal>
  );
}
export function Booking({ initial = {} }) {
  const { d, open, act, remember } = useApp();
  const [kind, set] = useState(initial.kind || "Car"),
    [id, choose] = useState(
      initial.vehicle ||
        d.vehicles?.find((v) => v.kind === kind)?.id ||
        (initial.kind ? undefined : d.vehicles?.[0]?.id),
    );
  const [sid, pick] = useState(initial.service || 1),
    [day, change] = useState(plus(d.now, 1)),
    [time, slot] = useState(""),
    [coupon, apply] = useState(""),
    [note, write] = useState(initial.concern || "");
  const v = d.vehicles?.find((v) => v.id === id),
    k = v?.kind || kind,
    s = d.services.find((x) => x.id == sid),
    base = s[k.toLowerCase()];
  const pct =
    d.coupons?.find((c) => c.code === coupon.trim().toUpperCase())?.pct || 0;
  function pause(type) {
    remember({ kind: k, service: sid, concern: note });
    open(type, type === "vehicle" ? { preset: k } : undefined);
  }
  return (
    <Modal title={v ? "Book a service" : "Service estimate"}>
      <Form
        submit={() =>
          act(
            "book",
            { id, service: sid, date: day, time, coupon, concern: note },
            "Booking requested",
            { go: "Bookings" },
          )
        }
      >
        {v ? (
          <Field
            label="Your vehicle"
            name="vehicle"
            options={d.vehicles.map((x) => [x.id, x.model + " · " + x.plate])}
            value={id}
            onChange={(e) => {
              choose(+e.target.value);
              slot("");
            }}
          />
        ) : (
          <RideSelect
            kind={kind}
            set={(k) => {
              set(k);
              choose(d.vehicles?.find((x) => x.kind === k)?.id);
            }}
          />
        )}
        {!v && note && (
          <div className="inset">
            <b>Service notes</b>
            <p>{note}</p>
          </div>
        )}
        <Field
          label="Service"
          name="service"
          options={d.services.map((x) => [x.id, x.title])}
          value={sid}
          onChange={(e) => pick(+e.target.value)}
        />
        <div className="line">
          <ServiceIcon id={sid} />
          <div>
            <b>{s.minutes} minutes</b>
            <p>{s.description}</p>
          </div>
        </div>
        {v && (
          <>
            <Field
              label="Arrival date · Dhaka time"
              name="date"
              type="date"
              min={d.now.slice(0, 10)}
              max={plus(d.now, 90)}
              value={day}
              onChange={(e) => {
                change(e.target.value);
                slot("");
              }}
            />
            <div className="grid grid-cols-4 gap-2">
              {d.hours.map((h) => {
                let full =
                  !day ||
                  day + "T" + h <= d.now ||
                  d.slots.some(
                    (t) =>
                      t.day_slot === day && t.arrival === h && t.booked >= 2,
                  ) ||
                  d.jobs.some(
                    (j) =>
                      j.vehicle_id === id &&
                      j.day_slot === day &&
                      j.arrival === h &&
                      !["Closed", "Cancelled"].includes(j.status),
                  );
                return (
                  <button
                    key={h}
                    disabled={full}
                    className={"chip " + (time === h ? "selected" : "")}
                    type="button"
                    onClick={() => slot(h)}
                  >
                    {h}
                  </button>
                );
              })}
            </div>
            <Field
              label="Service notes (optional)"
              name="concern"
              maxLength="500"
              optional
              value={note}
              onChange={(e) => write(e.target.value)}
              placeholder="Anything we should check?"
            />
            <Field
              name="coupon"
              label="Offer code (optional)"
              optional
              value={coupon}
              onChange={(e) => apply(e.target.value)}
              placeholder={d.coupons[0]?.code || "Enter code"}
            />
            {coupon && !pct && (
              <p>Unknown code. Check or clear it to continue.</p>
            )}
          </>
        )}
        <div className="inset">
          <div className="spread">
            <b>Labour estimate {pct > 0 && "−" + pct + "%"}</b>
            <h2>{money(Math.round((base * (100 - pct)) / 100))}</h2>
          </div>
          <p>
            Parts are quoted separately. You approve the final amount before
            repairs.
          </p>
        </div>
        {v ? (
          <Btn disabled={!time || (!!coupon && !pct)}>
            <CalendarPlus size={18} />
            Request booking
          </Btn>
        ) : d.me ? (
          <Btn type="button" onClick={() => pause("vehicle")}>
            Add a {kind.toLowerCase()}
          </Btn>
        ) : d.pages ? (
          <Btn type="button" onClick={() => pause("login")}>
            Continue as demo customer
          </Btn>
        ) : (
          <>
            <Btn type="button" onClick={() => pause("register")}>
              Create account to book <ArrowRight size={18} />
            </Btn>
            <button
              className="textbtn"
              type="button"
              onClick={() => pause("login")}
            >
              Already registered? Sign in
            </button>
          </>
        )}
      </Form>
    </Modal>
  );
}
