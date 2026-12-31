package bd.autocare;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest(
    properties = {
      "spring.profiles.active=demo",
      "spring.datasource.url=jdbc:h2:mem:tests;MODE=MySQL;DATABASE_TO_LOWER=TRUE"
    })
@AutoConfigureMockMvc
@Transactional
class WorkshopTests {
  @Autowired Workshop shop;
  @Autowired ObjectMapper mapper;
  @Autowired MockMvc mvc;
  final Person customer = new Person(1, "Customer", false),
      tech = new Person(2, "Mechanic", false),
      manager = new Person(3, "Manager", false),
      admin = new Person(4, "Admin", false),
      other = new Person(5, "Mechanic", false);

  void doIt(Person p, String name, Object... args) {
    var b = mapper.createObjectNode();
    for (int i = 0; i < args.length; i += 2)
      b.set((String) args[i], mapper.valueToTree(args[i + 1]));
    shop.command(p, name, b);
  }

  void assign() {
    doIt(manager, "assign", "id", 9, "version", 0, "mechanic", 2);
  }

  void quote(int v) {
    doIt(
        tech,
        "estimate",
        "id",
        9,
        "version",
        v,
        "labour",
        900,
        "items",
        List.of(Map.of("id", 2, "qty", 2)),
        "report",
        "Pads");
  }

  int stock() {
    return shop.db.queryForObject("select units from stock where id=2", Integer.class);
  }

  void reserve(int vehicle) {
    doIt(
        customer,
        "book",
        "id",
        vehicle,
        "service",
        1,
        "coupon",
        "drive10",
        "date",
        Rules.today().plusDays(4).toString(),
        "time",
        "09:00");
  }

  @Test
  void leadCannotApproveCustomerQuote() {
    assign();
    quote(1);
    assertThrows(
        ResponseStatusException.class, () -> doIt(manager, "approve", "id", 9, "version", 2));
    assertEquals(3, stock());
  }

  @Test
  void scopeEnforced() {
    assign();
    assertThrows(ResponseStatusException.class, () -> shop.job(other, 9));
    assertThrows(
        ResponseStatusException.class, () -> shop.job(new Person(44, "Customer", false), 9));
    assertThrows(ResponseStatusException.class, () -> doIt(customer, "access", "id", 3));
    assertThrows(ResponseStatusException.class, () -> doIt(manager, "staff", "role", "Admin"));
  }

  @Test
  void twoArrivalsButNoDuplicateCar() {
    reserve(1);
    assertThrows(ResponseStatusException.class, () -> reserve(1));
    reserve(2);
    doIt(
        customer,
        "vehicle",
        "model",
        "Test",
        "plate",
        "ABC3",
        "kind",
        "Car",
        "km",
        10,
        "year",
        2022,
        "due",
        9000,
        "date",
        "2028-01-01");
    int car = shop.db.queryForObject("select id from vehicles where plate='ABC3'", Integer.class);
    assertThrows(ResponseStatusException.class, () -> reserve(car));
  }

  @Test
  void labourDiscountOnly() {
    assertEquals(1990, Rules.total(1100, 1000, 10));
    assertEquals(751, Rules.total(1001, 0, 25));
  }

  @Test
  void changeArrivalBeforeAssignment() {
    var day = Rules.today().plusDays(9).toString();
    doIt(customer, "move", "id", 9, "version", 0, "date", day, "time", "14:00");
    assertEquals(day, shop.job(customer, 9).get("day_slot"));
    doIt(manager, "assign", "id", 9, "version", 1, "mechanic", 2);
    assertThrows(
        ResponseStatusException.class,
        () -> doIt(customer, "move", "id", 9, "version", 2, "date", day, "time", "15:00"));
  }

  @Test
  void revisionAndReplay() {
    assign();
    quote(1);
    doIt(customer, "revise", "id", 9, "version", 2, "reason", "Check again");
    quote(3);
    assertThrows(
        ResponseStatusException.class, () -> doIt(customer, "approve", "id", 9, "version", 2));
    assertEquals(3, stock());
    doIt(customer, "approve", "id", 9, "version", 4);
    assertEquals(1, stock());
    assertThrows(
        ResponseStatusException.class, () -> doIt(customer, "approve", "id", 9, "version", 4));
    assertEquals(1, stock());
  }

  @Test
  void stockCheckedAtApproval() {
    assign();
    quote(1);
    shop.db.update("update stock set units=1 where id=2");
    assertThrows(
        ResponseStatusException.class, () -> doIt(customer, "approve", "id", 9, "version", 2));
    assertEquals("Estimate", shop.job(customer, 9).get("status"));
    assertEquals(1, stock());
  }

  @Test
  void doNotChargeBeforeQc() {
    assertThrows(
        ResponseStatusException.class,
        () -> doIt(customer, "pay", "id", 1, "version", 0, "method", "Demo wallet"));
    doIt(tech, "finish", "id", 1, "version", 0, "note", "Done");
    doIt(manager, "redo", "id", 1, "version", 1, "note", "Recheck");
    doIt(tech, "finish", "id", 1, "version", 2, "note", "Checked again");
    doIt(manager, "pass", "id", 1, "version", 3, "note", "Ready");
    doIt(customer, "pay", "id", 1, "version", 4, "method", "Demo wallet");
    doIt(customer, "review", "id", 1, "version", 5, "rating", 5);
    assertEquals("Closed", shop.job(admin, 1).get("status"));
    assertEquals(
        33460, shop.db.queryForObject("select due_km from vehicles where id=1", Integer.class));
  }

  @Test
  void denyUntrustedPhotos() {
    assertThrows(ResponseStatusException.class, () -> Images.jpeg("bm90LWEtanBlZw=="));
  }

  @Test
  void forbidMissingCsrfAndAnonymousWrites() throws Exception {
    mvc.perform(post("/api/register").contentType("application/json").content("{}"))
        .andExpect(status().isForbidden());
    mvc.perform(post("/api/do/stock").with(csrf()).contentType("application/json").content("{}"))
        .andExpect(status().isUnauthorized());
    mvc.perform(get("/api/state"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.people").doesNotExist())
        .andExpect(jsonPath("$.jobs").doesNotExist());
  }

  @Test
  void restrictedDashboardData() {
    Map<String, Object> data = new HashMap<>();
    shop.read(tech, data);
    assertFalse(data.containsKey("people"));
    assertFalse(data.containsKey("ledger"));
    data.clear();
    shop.read(customer, data);
    assertFalse(data.containsKey("stock"));
    assertFalse(data.containsKey("shifts"));
  }

  int ask() {
    doIt(customer, "ticket", "issue", "Unusual sounds", "kind", "Bike");
    return shop.db.queryForObject("select max(id) from tickets", Integer.class);
  }

  @Test
  void workshopHandoff() {
    int n = ask();
    doIt(manager, "route", "id", n, "mechanic", 2);
    Map<String, Object> state = new HashMap<>();
    shop.read(tech, state);
    assertTrue(state.get("tickets").toString().contains("Unusual sounds"));
    shop.read(other, state);
    assertEquals(List.of(), state.get("tickets"));
    assertThrows(
        ResponseStatusException.class, () -> doIt(other, "reply", "id", n, "reply", "test"));
    doIt(tech, "reply", "id", n, "reply", "Check the wheel", "service", 3);
    assertThrows(
        ResponseStatusException.class, () -> doIt(manager, "reply", "id", n, "reply", "test"));
    assertThrows(
        ResponseStatusException.class,
        () -> doIt(new Person(99, "Customer", false), "readReply", "id", n));
    doIt(customer, "readReply", "id", n);
    assertEquals(
        3,
        shop.db.queryForObject(
            "select suggested_service from tickets where id=?", Integer.class, n));
    assertEquals(9, shop.db.queryForObject("select count(*) from jobs", Integer.class));
  }

  @Test
  void complaintPrivacy() {
    doIt(customer, "ticket", "issue", "Private question");
    int n = shop.db.queryForObject("select max(id) from tickets", Integer.class);
    assertThrows(
        ResponseStatusException.class, () -> doIt(manager, "route", "id", n, "mechanic", 2));
    assertThrows(
        ResponseStatusException.class, () -> doIt(tech, "reply", "id", n, "reply", "test"));
    doIt(admin, "reply", "id", n, "reply", "Received");
  }

  @Test
  void invalidAdvice() {
    int n = ask();
    assertThrows(
        ResponseStatusException.class, () -> doIt(customer, "route", "id", n, "mechanic", 2));
    assertThrows(ResponseStatusException.class, () -> doIt(admin, "route", "id", n, "mechanic", 1));
    assertThrows(
        ResponseStatusException.class,
        () -> doIt(manager, "reply", "id", n, "service", 99, "reply", "Unavailable"));
  }
}
