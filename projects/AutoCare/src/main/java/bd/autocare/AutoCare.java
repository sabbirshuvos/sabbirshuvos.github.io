package bd.autocare;

import java.time.*;
import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import org.springframework.http.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.web.server.ResponseStatusException;

@SpringBootApplication(
    exclude =
        org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration
            .class)
public class AutoCare {
  public static void main(String[] args) {
    SpringApplication.run(AutoCare.class, args);
  }

  @Bean
  BCryptPasswordEncoder encoder() {
    return new BCryptPasswordEncoder(11);
  }

  @Bean
  SecurityFilterChain filter(HttpSecurity http) throws Exception {
    return http.csrf(
            c ->
                c.csrfTokenRepository(new HttpSessionCsrfTokenRepository())
                    .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
        .securityContext(
            c -> c.securityContextRepository(new HttpSessionSecurityContextRepository()))
        .headers(
            h ->
                h.contentSecurityPolicy(
                    p ->
                        p.policyDirectives(
                            "default-src 'self'; object-src 'none'; base-uri 'none';"
                                + " frame-ancestors 'none'; img-src 'self' data: blob:; style-src"
                                + " 'self' 'unsafe-inline'; form-action 'self'")))
        .authorizeHttpRequests(
            a ->
                a.requestMatchers(
                        "/api/state", "/api/login", "/api/register", "/api/demo", "/api/health")
                    .permitAll()
                    .requestMatchers("/api/**")
                    .authenticated()
                    .anyRequest()
                    .permitAll())
        .exceptionHandling(e -> e.authenticationEntryPoint((req, res, x) -> res.sendError(401)))
        .requestCache(c -> c.disable())
        .logout(l -> l.disable())
        .build();
  }
}

class Rules {
  static final ZoneId DHAKA = ZoneId.of("Asia/Dhaka");
  static final List<String> HOURS =
      List.of("09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00");

  static LocalDate today() {
    return LocalDate.now(DHAKA);
  }

  static String now() {
    return LocalDateTime.now(DHAKA).withNano(0).toString().substring(0, 16);
  }

  static boolean demo(Environment env) {
    return env.matchesProfiles("demo") && !env.matchesProfiles("prod");
  }

  static void check(boolean ok, String message) {
    if (!ok) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
  }

  static void allow(boolean ok) {
    if (!ok)
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "This action is unavailable for your account.");
  }

  static int num(Object o) {
    return Integer.parseInt(String.valueOf(o));
  }

  static int total(int labour, int parts, int pct) {
    return Math.toIntExact(((long) labour * (100 - pct) + 50) / 100 + parts);
  }

  static String password(String p) {
    check(
        p.length() >= 10
            && !p.isBlank()
            && p.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= 72,
        "Use at least 10 characters and at most 72 bytes.");
    return p;
  }

  static String email(String raw) {
    String s = raw.strip().toLowerCase(Locale.ROOT);
    check(
        s.length() <= 160 && s.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"),
        "Enter a valid email address.");
    return s;
  }
}
