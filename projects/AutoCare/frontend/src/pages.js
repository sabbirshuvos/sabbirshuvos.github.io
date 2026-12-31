// Used exclusively by the GitHub Pages build. No accounts or network operations.
// All four roles work with the same fictional workshop inside one browser.
import fixture from "./sample.json";
const key = "autocare:workshop:v1";
const session = "autocare:profile:v1";
const now = () => new Date(Date.now() + 21600000).toISOString().slice(0, 16);
const date = () => now().slice(0, 10);
const next = (a) => 1 + Math.max(0, ...a.map((x) => x.id));
const byId = (a, id) => a.find((x) => x.id === Number(id));
function ensure(
  ok,
  message = "This action is not available for this demo role.",
) {
  if (!ok) throw new Error(message);
}
function seed() {
  const diff = Date.parse(date()) - Date.parse(fixture.now.slice(0, 10));
  return JSON.parse(JSON.stringify(fixture), (k, v) =>
    typeof v === "string" && /^\d{4}-\d\d-\d\d(?:T\d\d:\d\d)?$/.test(v)
      ? new Date(Date.parse(v.slice(0, 10)) + diff).toISOString().slice(0, 10) +
        v.slice(10)
      : v,
  );
}
function save(db) {
  try {
    localStorage.setItem(key, JSON.stringify(db));
  } catch {
    throw Error(
      "Demo storage is full. Use smaller photos or select Switch demo role → Reset demo.",
    );
  }
}
function snapshot(db, me) {
  const data = {
    now: now(),
    demo: true,
    pages: true,
    me: me ? { last_seen: 0, ...me } : null,
    services: db.services,
    hours: db.hours,
  };
  if (!me) return data;
  const tech = me.role === "Mechanic",
    customer = me.role === "Customer",
    admin = me.role === "Admin";
  const vehicles = db.vehicles.filter((v) => v.owner_id === me.id);
  const jobs = db.jobs.filter((j) =>
    customer
      ? !!byId(vehicles, j.vehicle_id)
      : !tech || j.mechanic_id === me.id,
  );
  const visible = (x) => !!byId(jobs, x.job_id);
  const slots = [];
  for (const j of db.jobs.filter(openJob)) {
    const match = slots.find(
      (x) => x.day_slot === j.day_slot && x.arrival === j.arrival,
    );
    if (match) match.booked++;
    else slots.push({ day_slot: j.day_slot, arrival: j.arrival, booked: 1 });
  }
  return {
    ...data,
    jobs,
    vehicles,
    slots,
    lines: db.lines.filter(visible),
    photos: db.photos.filter(visible),
    events: db.events.filter((x) => admin || visible(x)),
    tickets: db.tickets.filter((t) =>
      customer ? t.owner_id === me.id : !tech || t.assigned_id === me.id,
    ),
    coupons: db.coupons.filter((c) => !customer || c.active),
    stock: db.stock,
    people: db.people,
    ledger: db.ledger,
    shifts: db.shifts.filter((x) => !tech || x.user_id === me.id),
  };
}
const openJob = (j) => !["Cancelled", "Closed"].includes(j.status);
function action(db, me, a, b) {
  const { id, name, role } = me;
  const customer = role === "Customer",
    admin = role === "Admin",
    lead = admin || role === "Manager",
    tech = role === "Mechanic";
  const staff = byId(db.people, b.mechanic);
  const who = byId(db.people, b.id);
  const v = byId(db.vehicles, b.id);
  const t = byId(db.tickets, b.id);
  const log = (action, job_id = null) => {
    db.events.unshift({
      id: next(db.events),
      actor: id,
      stamp: now(),
      name,
      action,
      job_id,
    });
    db.events.length = Math.min(500, db.events.length);
  };
  function checkSlot(vehicle) {
    const matches = db.jobs.filter(
      (j) => openJob(j) && j.day_slot === b.date && j.arrival === b.time,
    );
    ensure(
      b.date + "T" + b.time > now() &&
        db.hours.includes(b.time) &&
        matches.length < 2 &&
        !matches.some((x) => x.vehicle_id === vehicle),
      "Choose another available time.",
    );
  }
  switch (a) {
    case "seen":
      me.last_seen = +b.event;
      return;
    case "vehicle": {
      ensure(customer);
      const plate = b.plate.trim().toUpperCase();
      ensure(
        !db.vehicles.some((x) => x.plate === plate),
        "This registration is already in the garage.",
      );
      db.vehicles.push({
        id: next(db.vehicles),
        owner_id: id,
        model: b.model,
        model_year: +b.year,
        kind: b.kind,
        plate,
        km: +b.km,
        due_km: +b.due,
        due_date: b.date,
      });
      return log("Vehicle added");
    }
    case "mileage":
      ensure(v?.owner_id === id);
      Object.assign(v, { km: +b.km, due_km: +b.due, due_date: b.date });
      return log("Reminder updated");
    case "book": {
      ensure(v?.owner_id === id);
      checkSlot(v.id);
      ensure(
        db.jobs.filter((j) => openJob(j) && j.vehicle_id === v.id).length < 3,
        "This vehicle has three open visits. Complete or cancel one first.",
      );
      const s = byId(db.services, b.service),
        fee = s[v.kind.toLowerCase()];
      const code = b.coupon?.trim().toUpperCase() || "";
      const pct = db.coupons.find((c) => c.active && c.code === code)?.pct || 0;
      ensure(!code || pct, "Offer unavailable.");
      const visit = next(db.jobs);
      db.jobs.unshift({
        id: visit,
        vehicle_id: v.id,
        service_id: s.id,
        day_slot: b.date,
        arrival: b.time,
        status: "Requested",
        concern: b.concern || "",
        base_fee: fee,
        labour: fee,
        pct,
        coupon: code,
        total: Math.round((fee * (100 - pct)) / 100),
        start_km: v.km,
        model: v.model,
        plate: v.plate,
        kind: v.kind,
        customer: name,
        mechanic_id: null,
        version: 0,
      });
      return log("Booking requested", visit);
    }
    case "ticket":
      ensure(customer);
      db.tickets.unshift({
        id: next(db.tickets),
        name,
        owner_id: id,
        vehicle_kind: b.kind,
        issue: b.issue,
        stamp: now(),
        acknowledged: false,
      });
      return log("Support requested");
    case "route":
      ensure(
        lead &&
          t?.vehicle_kind &&
          !t.reply &&
          staff?.active &&
          staff.role === "Mechanic",
      );
      Object.assign(t, { assigned_id: staff.id, assigned_name: staff.name });
      return log("Assigned question #" + t.id);
    case "reply":
      ensure(t && !t.reply && (lead || (tech && t.assigned_id === id)));
      Object.assign(t, {
        reply: b.reply,
        answered_id: id,
        author_name: name,
        suggested_service: (t.vehicle_kind && Number(b.service)) || null,
      });
      return log("Replied to question #" + t.id);
    case "readReply":
      ensure(t?.owner_id === id && t.reply);
      t.acknowledged = true;
      return;
    case "shift": {
      ensure(!customer);
      const shift = db.shifts.find((s) => s.user_id === id && !s.ended);
      if (shift) shift.ended = now();
      else
        db.shifts.unshift({
          id: next(db.shifts),
          user_id: id,
          name,
          started: now(),
          ended: null,
        });
      return log(shift ? "Clocked out" : "Clocked in");
    }
    case "staff": {
      ensure(admin);
      const uid = next(db.people);
      db.people.push({
        id: uid,
        role: b.role,
        name: b.name,
        active: true,
        email: "staff" + uid + "@demo.invalid",
      });
      return log("Added " + b.role);
    }
    case "access": {
      ensure(admin && who.role !== "Admin");
      ensure(
        !who.active ||
          !db.jobs.some(
            (j) =>
              openJob(j) &&
              (j.mechanic_id === who.id ||
                byId(db.vehicles, j.vehicle_id).owner_id === who.id),
          ),
        "Reassign or close open visits first.",
      );
      who.active = !who.active;
      return log("Changed access for " + who.name);
    }
    case "expense":
      ensure(admin);
      db.ledger.unshift({
        id: next(db.ledger),
        kind: b.kind,
        employee: who?.id,
        name: who?.name,
        amount: +b.amount,
        note: b.note,
        paid_on: date(),
      });
      return log("Recorded " + b.kind);
    case "stock":
      ensure(lead);
      db.stock.push({
        id: next(db.stock),
        name: b.name,
        units: +b.units,
        reorder_at: +b.threshold,
        price: +b.price,
        cost: +b.cost,
      });
      return log("Added " + b.name);
    case "restock":
      ensure(lead);
      byId(db.stock, b.id).units += +b.qty;
      return log("Stock received");
    case "coupon": {
      ensure(lead);
      const code = b.code.toUpperCase().trim();
      ensure(
        /^[A-Z0-9-]{3,22}$/.test(code) &&
          !db.coupons.some((x) => x.code === code),
        "Choose a unique code of 3–22 letters or numbers.",
      );
      db.coupons.push({ code, pct: +b.pct, active: true });
      return log("Created offer " + code);
    }
    case "toggle": {
      ensure(lead);
      const c = db.coupons.find((x) => x.code === b.code);
      c.active = !c.active;
      return log("Offer updated");
    }
  }
  const j = byId(db.jobs, b.id);
  ensure(j && +b.version === j.version, "Reopen the latest visit details.");
  const car = byId(db.vehicles, j.vehicle_id),
    owner = customer && car.owner_id === id,
    worker = tech && j.mechanic_id === id;
  const step = (allowed, status, note, changes = {}) => {
    ensure(allowed);
    Object.assign(j, changes, { status, version: j.version + 1 });
    return log(note, j.id);
  };
  const at = (...states) => states.includes(j.status);
  switch (a) {
    case "assign":
      return step(
        lead &&
          staff?.active &&
          staff?.role === "Mechanic" &&
          at("Requested", "Inspection", "Approved", "Repair"),
        at("Requested") ? "Inspection" : j.status,
        "Assigned to " + staff.name,
        { mechanic_id: staff.id, mechanic: staff.name },
      );
    case "move":
      checkSlot(car.id);
      return step(
        owner && at("Requested"),
        j.status,
        "Arrival changed to " + b.date + " at " + b.time,
        { day_slot: b.date, arrival: b.time },
      );
    case "cancel":
      return step(
        (owner || lead) && at("Requested", "Inspection", "Estimate"),
        "Cancelled",
        "Visit cancelled",
      );
    case "estimate": {
      db.lines = db.lines.filter((l) => l.job_id !== j.id);
      let total = Math.round((b.labour * (100 - j.pct)) / 100);
      for (const l of b.items) {
        const item = byId(db.stock, l.id);
        ensure(
          +l.qty > 0 && item.units >= +l.qty,
          "Insufficient stock of " + item.name,
        );
        db.lines.push({
          job_id: j.id,
          stock_id: item.id,
          qty: +l.qty,
          price: item.price,
          cost: item.cost,
          name: item.name,
        });
        total += l.qty * item.price;
      }
      return step(worker && at("Inspection"), "Estimate", "Quote submitted", {
        report: b.report,
        labour: +b.labour,
        total,
      });
    }
    case "revise":
      return step(
        owner && at("Estimate"),
        "Inspection",
        "Revision requested · " + b.reason,
      );
    case "approve": {
      for (const l of db.lines.filter((l) => l.job_id === j.id)) {
        const item = byId(db.stock, l.stock_id);
        ensure(
          item.units >= l.qty,
          "A part is out of stock. Request a revision.",
        );
        item.units -= l.qty;
      }
      return step(owner && at("Estimate"), "Approved", "Estimate approved");
    }
    case "start":
      return step(worker && at("Approved"), "Repair", "Repair started");
    case "finish":
      return step(
        worker && at("Repair"),
        "Quality",
        "Work completed for review",
        { work_note: b.note },
      );
    case "pass":
    case "redo":
      return step(
        lead && at("Quality"),
        a === "pass" ? "Ready" : "Repair",
        a === "pass" ? "Quality approved" : "Returned for rework",
        { qc_note: b.note },
      );
    case "pay": {
      if (j.service_id === 1) {
        car.due_km = car.km + 5000;
        const d = new Date(date());
        d.setUTCMonth(d.getUTCMonth() + 6);
        car.due_date = d.toISOString().slice(0, 10);
      }
      return step(owner && at("Ready"), "Closed", "Demo payment recorded", {
        method: b.method,
        paid_on: date(),
      });
    }
    case "review":
      return step(
        owner && at("Closed") && !j.rating,
        "Closed",
        "Review posted",
        { rating: +b.rating, review: b.review },
      );
    case "photo": {
      db.photos = db.photos.filter(
        (p) => p.job_id !== j.id || p.stage !== b.stage,
      );
      db.photos.push({
        job_id: j.id,
        stage: b.stage,
        url: "data:image/jpeg;base64," + b.data,
      });
      return step(
        worker && at("Inspection", "Approved", "Repair"),
        j.status,
        b.stage + " photo added",
      );
    }
    default:
      throw Error("Action unavailable in this browser demo.");
  }
}

export async function transport(url, opts = {}) {
  const respond = (body, status = 200) =>
    new Response(JSON.stringify(body), { status });
  try {
    const db = JSON.parse(localStorage.getItem(key) || "null") || seed();
    const me = byId(db.people, sessionStorage.getItem(session));
    if (url === "/api/state")
      return respond(snapshot(db, me?.active ? me : null));
    const b = JSON.parse(opts.body);
    if (url === "/api/demo") {
      const profile = b.id
        ? byId(db.people, b.id)
        : db.people.find((p) => p.role === b.role && p.active);
      ensure(
        profile?.active,
        "Profile disabled. Try a different role or reset the demo.",
      );
      save(db);
      sessionStorage.setItem(session, profile.id);
    } else if (url === "/api/logout") {
      sessionStorage.removeItem(session);
    } else if (url === "/api/reset") {
      localStorage.removeItem(key);
      sessionStorage.removeItem(session);
    } else {
      ensure(me?.active && url.startsWith("/api/do/"));
      action(db, me, url.slice(8), b);
      save(db);
    }
    return respond({});
  } catch (e) {
    return respond({ message: e.message }, 400);
  }
}
