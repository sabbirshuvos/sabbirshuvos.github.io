import { PDFDocument } from "pdf-lib";
// Rasterize the text with the browser's font fallback for multilingual names and plates.
export async function invoice(j, items, service, number) {
  await document.fonts.load("30px Bangla", "ঢাকা");
  const doc = await PDFDocument.create(),
    canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 1754;
  const g = canvas.getContext("2d");
  function page() {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 1240, 1754);
    g.fillStyle = "#ff571a";
    g.fillRect(0, 0, 1240, 20);
  }
  const draw = (
    s,
    x,
    y,
    size = 30,
    w = 500,
    width = 990,
    color = "#191a20",
  ) => {
    g.font = w + " " + size + "px Manrope, Bangla, sans-serif";
    g.fillStyle = color;
    g.fillText(s, x, y, width);
  };
  page();
  draw("AutoCare", 80, 150, 64, 850);
  draw("DEMO INVOICE", 826, 148, 34, 800, 370, "#d23a00");
  draw(number + "   /   " + j.paid_on, 80, 238, 33);
  draw(j.customer, 80, 314, 38, 700);
  draw(j.model + "  •  " + j.plate + "  •  " + j.start_km + " km", 80, 373, 29);
  const amount = (n) => "BDT " + Number(n).toLocaleString("en-US");
  function row(label, cost, y, weight = 500) {
    draw(label, 80, y, 30, weight, 765);
    draw(amount(cost), 881, y, 30, weight, 286);
  }
  row(service.title + "  /  Labour", j.labour, 478);
  let y = 478;
  for (const item of items)
    row(item.name + " × " + item.qty, item.qty * item.price, (y += 43));
  if (j.pct)
    row(
      "Labour discount (" + j.pct + "%)",
      Math.round((j.labour * (100 - j.pct)) / 100) - j.labour,
      (y += 43),
    );
  g.fillStyle = "#edeff1";
  g.fillRect(80, y + 38, 1080, 3);
  row("Total  /  " + j.method, j.total, y + 106, 800);
  draw("Payment simulated. No funds were transferred.", 80, 1660, 26, 600);
  const img = await doc.embedPng(canvas.toDataURL());
  doc
    .addPage([620, 877])
    .drawImage(img, { x: 0, y: 0, width: 620, height: 877 });
  const url = URL.createObjectURL(
      new Blob([await doc.save()], { type: "application/pdf" }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = number + "-invoice.pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
