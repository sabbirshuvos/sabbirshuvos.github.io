package bd.autocare;

import static bd.autocare.Rules.*;

import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.boot.*;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

@Component
class Setup implements ApplicationRunner {
  final JdbcTemplate db;
  final BCryptPasswordEncoder encoder;
  final Environment env;
  final AtomicBoolean ready = new AtomicBoolean();

  Setup(JdbcTemplate db, BCryptPasswordEncoder encoder, Environment env) {
    this.db = db;
    this.encoder = encoder;
    this.env = env;
  }

  @Override
  public void run(ApplicationArguments args) {
    if (demo(env)) {
      if (!"127.0.0.1".equals(env.getProperty("server.address"))
          || env.containsProperty("RAILWAY_PROJECT_ID")
          || !env.getRequiredProperty("spring.datasource.url").startsWith("jdbc:h2:"))
        throw new IllegalStateException(
            "Local demo requires loopback and H2. Use prod for hosting.");
    } else if (!env.matchesProfiles("prod")
        || !env.getRequiredProperty("spring.datasource.url").startsWith("jdbc:mysql:")) {
      throw new IllegalStateException("Select demo (local H2) or prod (MySQL).");
    }
    new org.springframework.transaction.support.TransactionTemplate(
            new org.springframework.jdbc.datasource.DataSourceTransactionManager(
                db.getDataSource()))
        .executeWithoutResult(t -> bootstrap());
    ready.set(true);
  }

  void bootstrap() {
    db.queryForObject("select id from shop_lock where id=1 for update", Integer.class);
    if (db.queryForObject("select count(*) from accounts", Integer.class) > 0) return;
    if (!demo(env)) {
      String mail = email(env.getRequiredProperty("ADMIN_EMAIL"));
      String secret = password(env.getRequiredProperty("ADMIN_PASSWORD"));
      check(secret.length() >= 16, "Admin password needs 16+ characters.");
      db.update(
          "insert into accounts(name,email,passhash,role,must_change) values (?,?,?,'Admin',true)",
          "Workshop admin",
          mail,
          encoder.encode(secret));
      return;
    }
    for (String[] u :
        new String[][] {
          {"Demo Customer", "Customer"},
          {"Demo Mechanic", "Mechanic"},
          {"Demo Manager", "Manager"},
          {"Demo Admin", "Admin"},
          {"Second Mechanic", "Mechanic"}
        }) {
      db.update(
          "insert into accounts(name,email,passhash,role) values(?,?,?,?)",
          u[0],
          (u[0].startsWith("Second") ? "second" : u[1].toLowerCase(java.util.Locale.ROOT))
              + "@demo.invalid",
          encoder.encode(UUID.randomUUID().toString()),
          u[1]);
    }
    db.update(
        "insert into vehicles(owner_id,model,model_year,kind,plate,km,due_km,due_date)"
            + " values(1,'Toyota GR86',2023,'Car','DEMO-CAR-01',28460,30000,?),(1,'KTM Duke"
            + " 390',2024,'Bike','DEMO-BIKE-01',6890,7000,?)",
        today().plusDays(20).toString(),
        today().plusDays(6).toString());
    db.update(
        "insert into stock(name,units,reorder_at,cost,price) values ('Oil"
            + " filter',18,5,350,550),('Brake pads',3,4,1300,1750),('Air"
            + " filter',8,4,500,850),('Spark plug',20,6,280,400),('Coolant 1L',2,3,450,650)");
    db.update("insert into coupons(code,pct) values ('DRIVE10',10)");
    db.update(
        "insert into"
            + " jobs(vehicle_id,service_id,mechanic_id,day_slot,arrival,status,concern,report,base_fee,labour,pct,total,start_km)"
            + " values(1,1,2,?,'09:00','Repair','Routine check before a road trip.','Replace the"
            + " oil filter during scheduled servicing.',2500,2500,0,3050,28460)",
        today().toString());
    db.update("insert into parts values(1,1,1,550,350)");
    int i = 0;
    for (String event :
        new String[] {
          "Booking requested",
          "Assigned to Demo Mechanic",
          "Estimate submitted",
          "Estimate approved",
          "Repair started"
        }) {
      db.update(
          "insert into events(actor,job_id,action,stamp) values(?,1,?,?)",
          new int[] {1, 3, 2, 1, 2}[i],
          event,
          today() + "T09:" + String.format("%02d", i * 9));
      i++;
    }
    for (int k = 1; k < 8; k++) {
      String d = today().minusDays(k * 24L).toString();
      db.update(
          "insert into"
              + " jobs(vehicle_id,service_id,mechanic_id,day_slot,arrival,status,concern,base_fee,labour,pct,total,start_km,paid_on,method,rating)"
              + " select ?,id,2,?,'11:00','Closed','Sample service',car,car,0,car,?,?, 'Demo"
              + " card',5 from services where id=?",
          1,
          d,
          28460 - 850 * k,
          d,
          k + 1);
    }
    db.update(
        "insert into"
            + " jobs(vehicle_id,service_id,day_slot,arrival,status,concern,base_fee,labour,pct,total,start_km)"
            + " values(2,3,?,'11:00','Requested','Please check wheel balance.',650,650,0,650,6890)",
        today().plusDays(2).toString());
    db.update(
        "insert into events(actor,job_id,action,stamp) values(1,9,'Booking requested',?)", now());
  }
}
