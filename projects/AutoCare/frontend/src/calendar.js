// Export a private reminder without embedding the plate or customer information.
export function calendar(j, service) {
  const fmt = (d) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const start = new Date(j.day_slot + "T" + j.arrival + ":00+06:00");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AutoCare//Dhaka Workshop//EN",
    "BEGIN:VEVENT",
    "UID:visit-" + j.id + "@" + location.hostname,
    "SEQUENCE:" + j.version,
    "DTSTAMP:" + fmt(new Date()),
    "DTSTART:" + fmt(start),
    "DTEND:" + fmt(new Date(start.getTime() + service.minutes * 60000)),
    "SUMMARY:AutoCare - " + service.title,
    "URL:" + location.origin + location.pathname + "#visit-" + j.id,
    "STATUS:" + (j.status === "Requested" ? "TENTATIVE" : "CONFIRMED"),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }),
  );
  a.download = "AutoCare-visit-" + j.id + ".ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
