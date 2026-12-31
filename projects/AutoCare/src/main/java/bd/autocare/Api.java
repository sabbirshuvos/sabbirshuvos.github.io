package bd.autocare;

import static bd.autocare.Rules.*;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.*;
import java.util.*;
import org.springframework.dao.*;
import org.springframework.http.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

record Person(long id, String role, boolean change) {
  boolean customer() {
    return role.equals("Customer");
  }

  boolean tech() {
    return role.equals("Mechanic");
  }

  boolean admin() {
    return role.equals("Admin");
  }

  boolean lead() {
    return admin() || role.equals("Manager");
  }
}

@RestController
@RequestMapping("/api")
class Api {
  final Setup setup;
  final Workshop shop;
  final Map<String, Integer> counts = new HashMap<>();
  long window;

  Api(Setup setup, Workshop shop) {
    this.setup = setup;
    this.shop = shop;
  }

  @ExceptionHandler(ResponseStatusException.class)
  ResponseEntity<?> error(ResponseStatusException e) {
    return ResponseEntity.status(e.getStatusCode()).body(Map.of("message", e.getReason()));
  }

  @ExceptionHandler(DuplicateKeyException.class)
  ResponseEntity<?> duplicate() {
    return ResponseEntity.badRequest()
        .body(
            Map.of("message", "This entry already exists. Check the plate, email, code or name."));
  }

  @ExceptionHandler({java.time.DateTimeException.class, NumberFormatException.class})
  ResponseEntity<?> invalid() {
    return ResponseEntity.badRequest().body(Map.of("message", "Check your dates and numbers."));
  }

  @GetMapping("/health")
  Map<String, ?> health() {
    if (!setup.ready.get())
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Starting");
    return Map.of("ok", setup.db.queryForObject("select 1", Integer.class) == 1);
  }

  synchronized void throttle(String key, int limit) {
    long time = System.currentTimeMillis() / 300000;
    if (window != time) {
      counts.clear();
      window = time;
    }
    if (counts.size() > 30000 || counts.merge(key, 1, Integer::sum) > limit)
      throw new ResponseStatusException(
          HttpStatus.TOO_MANY_REQUESTS, "Too many attempts. Try again in five minutes.");
  }

  Map<String, Object> current(HttpServletRequest req) {
    if (req.getUserPrincipal() == null) return null;
    var rows =
        setup.db.queryForList(
            "select id,email,name,role,must_change,last_seen,generation from accounts where"
                + " active=true and id=?",
            Long.parseLong(req.getUserPrincipal().getName()));
    if (rows.isEmpty()
        || !Objects.equals(rows.getFirst().get("generation"), req.getSession().getAttribute("v"))) {
      req.getSession().invalidate();
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please sign in again.");
    }
    return rows.getFirst();
  }

  Person user(Map<String, Object> m) {
    allow(m != null);
    return new Person(
        ((Number) m.get("id")).longValue(),
        (String) m.get("role"),
        Boolean.TRUE.equals(m.get("must_change")));
  }

  @GetMapping("/state")
  @Transactional(readOnly = true)
  Map<String, Object> state(HttpServletRequest req, CsrfToken token) {
    health();
    var out = new LinkedHashMap<String, Object>();
    out.put("csrf", token.getToken());
    out.put("demo", demo(setup.env));
    out.put("now", now());
    out.put("hours", HOURS);
    out.put("services", setup.db.queryForList("select * from services order by id"));
    var m = current(req);
    out.put("me", m);
    if (m != null && !user(m).change()) shop.read(user(m), out);
    return out;
  }

  @PostMapping({"/register", "/login", "/demo"})
  void enter(HttpServletRequest req, HttpServletResponse res, @RequestBody JsonNode body) {
    health();
    var path = req.getServletPath();
    String mail;
    if (path.equals("/api/demo")) {
      allow(demo(setup.env) && req.getRemoteAddr().equals("127.0.0.1"));
      mail = body.path("role").asText().toLowerCase(Locale.ROOT) + "@demo.invalid";
    } else {
      throttle(req.getRemoteAddr(), 60);
      mail = email(body.path("email").asText());
      throttle("user:" + mail, 12);
      if (path.equals("/api/register")) {
        throttle("new:" + req.getRemoteAddr(), 12);
        shop.create(body, "Customer", mail, false);
      }
    }
    var result =
        setup.db.queryForList(
            "select id,role,passhash,generation from accounts where active=true and email=?", mail);
    check(!result.isEmpty(), "Check your email and password.");
    var m = result.getFirst();
    if (!path.equals("/api/demo") && !path.equals("/api/register")) {
      var p = body.path("password").asText();
      check(
          p.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= 72
              && setup.encoder.matches(p, (String) m.get("passhash")),
          "Check your email and password.");
    }
    req.getSession().invalidate();
    req.getSession().setAttribute("v", m.get("generation"));
    var ctx = SecurityContextHolder.createEmptyContext();
    ctx.setAuthentication(
        UsernamePasswordAuthenticationToken.authenticated(
            m.get("id").toString(),
            null,
            List.of(new SimpleGrantedAuthority("ROLE_" + m.get("role")))));
    SecurityContextHolder.setContext(ctx);
    new HttpSessionSecurityContextRepository().saveContext(ctx, req, res);
    shop.event(num(m.get("id")), null, "Signed in");
  }

  @PostMapping("/logout")
  void exit(HttpServletRequest req) {
    req.getSession().invalidate();
    SecurityContextHolder.clearContext();
  }

  @PostMapping("/do/{action}")
  @Transactional
  void act(@PathVariable String action, @RequestBody JsonNode body, HttpServletRequest req) {
    // Serialize writes for a single small workshop, including slot and stock checks.
    setup.db.queryForObject("select id from shop_lock where id=1 for update", Integer.class);
    Person p = user(current(req));
    if (action.equals("ticket")) throttle("support:" + p.id(), 10);
    if (action.equals("vehicle")) throttle("vehicle:" + p.id(), 15);
    if (action.equals("password")) {
      throttle("pass:" + p.id(), 10);
      var hash =
          setup.db.queryForObject("select passhash from accounts where id=?", String.class, p.id());
      String old = body.path("old").asText(), next = password(body.path("password").asText());
      check(
          old.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= 72
              && setup.encoder.matches(old, hash)
              && !old.equals(next),
          "Check your current password and choose a new one.");
      setup.db.update(
          "update accounts set generation=generation+1,must_change=false,passhash=? where id=?",
          setup.encoder.encode(next),
          p.id());
      shop.event(p.id(), null, "Password changed");
      exit(req);
      return;
    }
    allow(!p.change());
    shop.command(p, action, body);
  }

  @GetMapping(value = "/photo/{id}/{stage}", produces = "image/jpeg")
  byte[] photo(@PathVariable int id, @PathVariable String stage, HttpServletRequest req) {
    var p = user(current(req));
    allow(!p.change());
    shop.job(p, id);
    var rows =
        setup.db.query(
            "select photo from photos where job_id=? and stage=?",
            (rs, i) -> rs.getBytes(1),
            id,
            stage);
    check(!rows.isEmpty(), "Image missing.");
    return rows.getFirst();
  }
}
