package bd.autocare;

import static bd.autocare.Rules.*;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
class Workshop {
  final JdbcTemplate db;
  final Setup setup;

  Workshop(Setup setup) {
    this.setup = setup;
    this.db = setup.db;
  }

  static String field(JsonNode b, String key, int max, boolean needed) {
    String s = b.path(key).asText("").strip();
    check(
        (!needed || !s.isBlank()) && s.length() <= max,
        "Check " + key + " (up to " + max + " characters).");
    return s;
  }

  static String text(JsonNode b, String key, int max) {
    return field(b, key, max, true);
  }

  static int integer(JsonNode b, String key, int min, int max) {
    int n = num(b.path(key).asText());
    check(n >= min && n <= max, "Enter " + key + " from " + min + " to " + max + ".");
    return n;
  }

  static int id(JsonNode b) {
    return integer(b, "id", 1, Integer.MAX_VALUE);
  }

  Map<String, Object> one(String query, Object... args) {
    var rows = db.queryForList(query, args);
    check(!rows.isEmpty(), "Record not found or unavailable.");
    return rows.getFirst();
  }

  long insert(String query, Object... args) {
    var keys = new org.springframework.jdbc.support.GeneratedKeyHolder();
    db.update(
        conn -> {
          var stmt = conn.prepareStatement(query, new String[] {"id"});
          for (int i = 0; i < args.length; i++) stmt.setObject(i + 1, args[i]);
          return stmt;
        },
        keys);
    return keys.getKey().longValue();
  }

  void event(long actor, Number job, String action) {
    db.update(
        "insert into events(actor,job_id,action,stamp) values(?,?,?,?)", actor, job, action, now());
  }

  void create(JsonNode b, String role, String mail, boolean temp) {
    check(!mail.endsWith("@demo.invalid"), "Use your own email address.");
    db.update(
        "insert into accounts(name,email,passhash,role,must_change) values(?,?,?,?,?)",
        text(b, "name", 75),
        mail,
        setup.encoder.encode(password(b.path("password").asText())),
        role,
        temp);
  }

  // Only internal numeric identities enter these predicates. No request text is interpolated.
  String scope(Person p) {
    return p.lead() ? "1=1" : p.customer() ? "v.owner_id=" + p.id() : "j.mechanic_id=" + p.id();
  }

  static final String JOBS = " jobs j join vehicles v on v.id=j.vehicle_id ";

  Map<String, Object> job(Person p, int id) {
    return one("select j.*,v.owner_id from " + JOBS + "where j.id=? and " + scope(p), id);
  }

  void read(Person p, Map<String, Object> o) {
    String where = " where " + scope(p);
    o.put(
        "jobs",
        db.queryForList(
            "select j.*,v.model,v.plate,v.kind,a.name customer,m.name mechanic from "
                + JOBS
                + "join accounts a on a.id=v.owner_id left join accounts m on m.id=j.mechanic_id"
                + where
                + " order by j.id desc"));
    o.put(
        "lines",
        db.queryForList(
            "select l.job_id,l.qty,l.price,s.name"
                + (p.lead() ? ",l.cost" : "")
                + " from "
                + JOBS
                + "join parts l on l.job_id=j.id join stock s on s.id=l.stock_id"
                + where));
    o.put(
        "photos",
        db.queryForList(
            "select f.job_id,f.stage from " + JOBS + "join photos f on f.job_id=j.id" + where));
    String visibility = p.admin() ? "" : " where e.job_id is not null and " + scope(p);
    o.put(
        "events",
        db.queryForList(
            "select e.*,a.name from events e join accounts a on a.id=e.actor left join jobs j on"
                + " j.id=e.job_id left join vehicles v on v.id=j.vehicle_id"
                + visibility
                + " order by e.id desc limit 500"));
    if (p.customer()) {
      o.put(
          "vehicles",
          db.queryForList("select * from vehicles where owner_id=? order by id", p.id()));
      o.put(
          "slots",
          db.queryForList(
              "select day_slot,arrival,count(*) booked from jobs where day_slot>=? and status not"
                  + " in ('Cancelled','Closed') group by day_slot,arrival",
              today().toString()));
    }
    if (!p.tech()) {
      o.put(
          "coupons",
          db.queryForList("select * from coupons" + (p.customer() ? " where active=true" : "")));
    }
    String ticketScope =
        p.customer()
            ? " where t.owner_id=" + p.id()
            : p.tech() ? " where t.vehicle_kind is not null and t.assigned_id=" + p.id() : "";
    o.put(
        "tickets",
        db.queryForList(
            "select t.*,a.name,m.name assigned_name,r.name author_name from tickets t join accounts"
                + " a on a.id=t.owner_id left join accounts m on m.id=t.assigned_id left join"
                + " accounts r on r.id=t.answered_id"
                + ticketScope
                + " order by t.id desc"));
    if (!p.customer()) {
      o.put(
          "stock",
          db.queryForList(
              "select id,name,units,reorder_at,price"
                  + (p.lead() ? ",cost" : "")
                  + " from stock order by name"));
      o.put(
          "shifts",
          db.queryForList(
              "select s.*,a.name from shifts s join accounts a on a.id=s.user_id"
                  + (p.lead() ? "" : " where s.user_id=" + p.id())
                  + " order by s.id desc limit 300"));
    }
    if (p.lead()) {
      o.put(
          "people",
          db.queryForList("select id,name,email,role,active from accounts order by name"));
      o.put(
          "ledger",
          db.queryForList(
              "select l.*,a.name from ledger l left join accounts a on l.employee=a.id order by"
                  + " l.id desc"));
    }
  }

  void validateSlot(LocalDate date, String time, int vehicle) {
    check(
        HOURS.contains(time)
            && date.atTime(LocalTime.parse(time)).isAfter(LocalDateTime.now(DHAKA))
            && !date.isAfter(today().plusDays(90)),
        "Select a future slot in the next 90 days.");
    var filled =
        db.queryForList(
            "select vehicle_id from jobs where day_slot=? and arrival=? and status not in"
                + " ('Closed','Cancelled')",
            date.toString(),
            time);
    check(
        filled.size() < 2 && filled.stream().noneMatch(x -> num(x.get("vehicle_id")) == vehicle),
        "Arrival slot taken. Choose another time.");
  }

  void command(Person p, String action, JsonNode b) {
    long actor = p.id();
    switch (action) {
      case "vehicle" -> {
        allow(p.customer());
        String kind = text(b, "kind", 5);
        check(List.of("Car", "Bike").contains(kind), "Select car or bike.");
        int km = integer(b, "km", 0, 3000000);
        var due = LocalDate.parse(text(b, "date", 10));
        db.update(
            "insert into vehicles(owner_id,model,model_year,kind,plate,km,due_km,due_date)"
                + " values(?,?,?,?,?,?,?,?)",
            actor,
            text(b, "model", 65),
            integer(b, "year", 1900, today().getYear() + 1),
            kind,
            text(b, "plate", 30).toUpperCase(Locale.ROOT),
            km,
            integer(b, "due", 0, 3100000),
            due.toString());
        event(actor, null, "Vehicle added");
      }
      case "mileage" -> {
        allow(p.customer());
        check(
            db.update(
                    "update vehicles set km=?,due_km=?,due_date=? where id=? and owner_id=?",
                    integer(b, "km", 0, 3000000),
                    integer(b, "due", 0, 3100000),
                    LocalDate.parse(text(b, "date", 10)).toString(),
                    id(b),
                    actor)
                == 1,
            "Vehicle missing.");
        event(actor, null, "Maintenance reminder updated");
      }
      case "book" -> {
        allow(p.customer());
        var v = one("select * from vehicles where id=? and owner_id=?", id(b), actor);
        var s = one("select * from services where id=?", integer(b, "service", 1, 8));
        var date = LocalDate.parse(text(b, "date", 10));
        String time = text(b, "time", 5);
        validateSlot(date, time, id(b));
        check(
            db.queryForObject(
                    "select count(*) from jobs where vehicle_id=? and status not in"
                        + " ('Closed','Cancelled')",
                    Integer.class,
                    id(b))
                < 3,
            "This vehicle already has three open visits.");
        String code = field(b, "coupon", 22, false).toUpperCase(Locale.ROOT);
        int pct =
            code.isEmpty()
                ? 0
                : num(one("select pct from coupons where code=? and active=true", code).get("pct"));
        int base = num(v.get("kind").equals("Bike") ? s.get("bike") : s.get("car"));
        long n =
            insert(
                "insert into"
                    + " jobs(vehicle_id,service_id,day_slot,arrival,status,concern,base_fee,labour,pct,coupon,total,start_km)"
                    + " values(?,?,?,?,'Requested',?,?,?,?,?,?,?)",
                id(b),
                s.get("id"),
                date.toString(),
                time,
                field(b, "concern", 500, false),
                base,
                base,
                pct,
                code,
                total(base, 0, pct),
                v.get("km"));
        event(actor, n, "Booking requested");
      }
      case "ticket" -> {
        allow(p.customer());
        String kind = b.path("kind").asText("");
        check(List.of("", "Car", "Bike").contains(kind), "Select a car or bike.");
        db.update(
            "insert into tickets(owner_id,issue,stamp,vehicle_kind) values(?,?,?,?)",
            actor,
            text(b, "issue", 500),
            now(),
            kind.isEmpty() ? null : kind);
        event(actor, null, kind.isEmpty() ? "Support requested" : "Vehicle advice requested");
      }
      case "route" -> {
        allow(p.lead());
        int who = integer(b, "mechanic", 1, Integer.MAX_VALUE);
        one("select id from accounts where id=? and active=true and role='Mechanic'", who);
        check(
            db.update(
                    "update tickets set assigned_id=? where id=? and vehicle_kind is not null and"
                        + " reply is null",
                    who,
                    id(b))
                == 1,
            "Request not available.");
        event(actor, null, "Assigned advice #" + id(b) + " to mechanic #" + who);
      }
      case "reply" -> {
        allow(p.tech() || p.lead());
        var t = one("select * from tickets where id=? and reply is null", id(b));
        boolean advice = t.get("vehicle_kind") != null;
        if (p.tech())
          allow(advice && t.get("assigned_id") != null && num(t.get("assigned_id")) == actor);
        var service =
            advice && !b.path("service").asText("").isBlank() ? integer(b, "service", 1, 8) : null;
        check(
            db.update(
                    "update tickets set reply=?, answered_id=?, suggested_service=? where id=? and"
                        + " reply is null",
                    text(b, "reply", 500),
                    actor,
                    service,
                    id(b))
                == 1,
            "Reply already sent.");
        event(actor, null, "Replied to ticket #" + id(b));
      }
      case "readReply" -> {
        allow(p.customer());
        check(
            db.update(
                    "update tickets set acknowledged=true where id=? and owner_id=? and reply is"
                        + " not null",
                    id(b),
                    actor)
                == 1,
            "Reply unavailable.");
      }
      case "staff" -> {
        allow(p.admin());
        String role = text(b, "role", 12);
        check(List.of("Mechanic", "Manager").contains(role), "Choose a staff role.");
        create(b, role, email(text(b, "email", 160)), true);
        event(actor, null, "Added " + role);
      }
      case "access" -> {
        allow(p.admin());
        int id = id(b);
        var a = one("select * from accounts where id=? and role<>'Admin'", id);
        if (Boolean.TRUE.equals(a.get("active"))) {
          check(
              db.queryForObject(
                      "select count(*) from "
                          + JOBS
                          + "where (j.mechanic_id=? or v.owner_id=?) and j.status not in"
                          + " ('Closed','Cancelled')",
                      Integer.class,
                      id,
                      id)
                  == 0,
              "Close or reassign open visits first.");
          db.update("update shifts set ended=? where user_id=? and ended is null", now(), id);
        }
        db.update("update accounts set active=not active,generation=generation+1 where id=?", id);
        event(actor, null, "Changed access for " + a.get("name"));
      }
      case "shift" -> {
        allow(!p.customer());
        int done =
            db.update("update shifts set ended=? where user_id=? and ended is null", now(), actor);
        if (done == 0) db.update("insert into shifts(user_id,started) values(?,?)", actor, now());
        event(actor, null, done == 0 ? "Clocked in" : "Clocked out");
      }
      case "stock" -> {
        allow(p.lead());
        String name = text(b, "name", 60);
        db.update(
            "insert into stock(name,units,reorder_at,cost,price) values(?,?,?,?,?)",
            name,
            integer(b, "units", 0, 100000),
            integer(b, "threshold", 0, 10000),
            integer(b, "cost", 0, 1000000),
            integer(b, "price", 1, 1000000));
        event(actor, null, "New stock item • " + name);
      }
      case "restock" -> {
        allow(p.lead());
        int qty = integer(b, "qty", 1, 100000);
        check(
            db.update("update stock set units=units+? where id=?", qty, id(b)) == 1,
            "Unknown item.");
        event(actor, null, "Received " + qty + " units of #" + id(b));
      }
      case "coupon" -> {
        allow(p.lead());
        String code = text(b, "code", 22).toUpperCase(Locale.ROOT);
        check(code.matches("[A-Z0-9-]{3,22}"), "Use a short code with letters and numbers.");
        db.update("insert into coupons(code,pct) values(?,?)", code, integer(b, "pct", 1, 90));
        event(actor, null, "Created offer " + code);
      }
      case "toggle" -> {
        allow(p.lead());
        String code = text(b, "code", 22);
        db.update("update coupons set active=not active where code=?", code);
        event(actor, null, "Changed offer " + code);
      }
      case "expense" -> {
        allow(p.admin());
        String kind = text(b, "kind", 12);
        check(List.of("Salary", "Expense").contains(kind), "Check type.");
        Object who =
            kind.equals("Salary")
                ? one("select id from accounts where id=? and role<>'Customer'", id(b)).get("id")
                : null;
        db.update(
            "insert into ledger(kind,employee,amount,note,paid_on) values(?,?,?,?,?)",
            kind,
            who,
            integer(b, "amount", 1, 10000000),
            text(b, "note", 130),
            today().toString());
        event(actor, null, "Recorded " + kind);
      }
      case "seen" ->
          db.update(
              "update accounts set last_seen=? where id=?",
              integer(b, "event", 0, Integer.MAX_VALUE),
              actor);
      default -> transition(p, action, b);
    }
  }

  void transition(Person p, String action, JsonNode b) {
    int id = id(b);
    var j = job(p, id);
    String old = (String) j.get("status");
    check(
        integer(b, "version", 0, Integer.MAX_VALUE) == num(j.get("version")),
        "This visit changed. Reopen the latest details first.");
    boolean admin = p.lead(), tech = p.tech(), owner = p.customer();
    String next = old, label;
    switch (action) {
      case "assign" -> {
        allow(admin && List.of("Requested", "Inspection", "Approved", "Repair").contains(old));
        int who = integer(b, "mechanic", 1, Integer.MAX_VALUE);
        var m =
            one("select name from accounts where id=? and role='Mechanic' and active=true", who);
        db.update("update jobs set mechanic_id=? where id=?", who, id);
        if (old.equals("Requested")) next = "Inspection";
        label = "Assigned to " + m.get("name");
      }
      case "move" -> {
        allow(owner && old.equals("Requested"));
        var date = LocalDate.parse(text(b, "date", 10));
        var time = text(b, "time", 5);
        validateSlot(date, time, num(j.get("vehicle_id")));
        db.update("update jobs set day_slot=?,arrival=? where id=?", date.toString(), time, id);
        label = "Arrival changed to " + date + " at " + time;
      }
      case "cancel" -> {
        allow((owner || admin) && List.of("Requested", "Inspection", "Estimate").contains(old));
        next = "Cancelled";
        label = "Visit cancelled";
      }
      case "estimate" -> {
        allow(tech && old.equals("Inspection"));
        int labour = integer(b, "labour", 1, 1000000), parts = 0;
        db.update("delete from parts where job_id=?", id);
        var lines = b.path("items");
        check(lines.isArray() && lines.size() <= 20, "Choose up to 20 items.");
        for (var line : lines) {
          var item = one("select * from stock where id=?", id(line));
          int qty = integer(line, "qty", 1, 20);
          check(qty <= num(item.get("units")), "Not enough " + item.get("name"));
          db.update(
              "insert into parts values(?,?,?,?,?)",
              id,
              id(line),
              qty,
              item.get("price"),
              item.get("cost"));
          parts += qty * num(item.get("price"));
        }
        int sum = total(labour, parts, num(j.get("pct")));
        db.update(
            "update jobs set report=?,labour=?,total=? where id=?",
            text(b, "report", 650),
            labour,
            sum,
            id);
        next = "Estimate";
        label = "Quote submitted • BDT " + sum;
      }
      case "revise" -> {
        allow(owner && old.equals("Estimate"));
        next = "Inspection";
        label = "Revision requested • " + text(b, "reason", 180);
      }
      case "approve" -> {
        allow(owner && old.equals("Estimate"));
        for (var line : db.queryForList("select * from parts where job_id=?", id))
          check(
              db.update(
                      "update stock set units=units-? where id=? and units>=?",
                      line.get("qty"),
                      line.get("stock_id"),
                      line.get("qty"))
                  == 1,
              "A part is out of stock. Request a revision or contact the workshop.");
        next = "Approved";
        label = "Estimate approved • BDT " + j.get("total");
      }
      case "start" -> {
        allow(tech && old.equals("Approved"));
        next = "Repair";
        label = "Repair started";
      }
      case "finish" -> {
        allow(tech && old.equals("Repair"));
        db.update("update jobs set work_note=? where id=?", text(b, "note", 500), id);
        next = "Quality";
        label = "Work completed for review";
      }
      case "pass", "redo" -> {
        allow(admin && old.equals("Quality"));
        db.update("update jobs set qc_note=? where id=?", text(b, "note", 500), id);
        next = action.equals("pass") ? "Ready" : "Repair";
        label =
            next.equals("Ready")
                ? "Quality approved • ready for collection"
                : "Returned for rework";
      }
      case "pay" -> {
        allow(owner && old.equals("Ready"));
        String how = text(b, "method", 30);
        check(List.of("Demo card", "Demo wallet").contains(how), "Choose a demo payment method.");
        db.update("update jobs set method=?,paid_on=? where id=?", how, today().toString(), id);
        if (num(j.get("service_id")) == 1)
          db.update(
              "update vehicles set due_km=km+5000,due_date=? where id=?",
              today().plusMonths(6).toString(),
              j.get("vehicle_id"));
        next = "Closed";
        label = "Demo payment recorded • invoice available";
      }
      case "review" -> {
        allow(owner && old.equals("Closed") && j.get("rating") == null);
        db.update(
            "update jobs set rating=?,review=? where id=?",
            integer(b, "rating", 1, 5),
            field(b, "review", 400, false),
            id);
        label = "Customer review posted";
      }
      case "photo" -> {
        allow(tech && List.of("Inspection", "Approved", "Repair").contains(old));
        String stage = text(b, "stage", 8);
        check(List.of("Before", "After").contains(stage), "Choose a photo type.");
        byte[] image = Images.jpeg(text(b, "data", 1000000));
        db.update("delete from photos where job_id=? and stage=?", id, stage);
        db.update("insert into photos(job_id,stage,photo) values(?,?,?)", id, stage, image);
        label = stage + " photo uploaded";
      }
      default ->
          throw new org.springframework.web.server.ResponseStatusException(
              org.springframework.http.HttpStatus.BAD_REQUEST, "Unknown action");
    }
    db.update("update jobs set status=?,version=version+1 where id=?", next, id);
    event(p.id(), id, label);
  }
}
