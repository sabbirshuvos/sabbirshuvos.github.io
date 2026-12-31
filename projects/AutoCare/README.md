# AutoCare 1.1

**[Open live demo ↗](https://sabbirshuvos.github.io/autocare/)** · Created by **[Md. Sabbir Ahmmed Shuvo](https://github.com/sabbirshuvos)**

A single-workshop web application for car and motorcycle service in Dhaka. Customers can compare labour prices, book a time, review a parts breakdown and follow a job through inspection, repair, quality review and pickup.

**[বাংলায় চালানোর নিয়ম](START-HERE-BN.txt)** · **[Railway setup in Bangla](docs/DEPLOY-BN.md)** · **[Architecture and testing](docs/ENGINEERING.md)**

[![AutoCare for cars and motorcycles](src/main/resources/static/coupe.webp)](https://sabbirshuvos.github.io/autocare/)

## Try the browser demo

Choose **Explore demo → Customer** and book a visit. Switch to **Manager** to assign it to Demo Mechanic, then choose **Mechanic** to quote the work. The **Admin** view includes inventory, staff, spending and reports. In the role menu, **Reset demo** restores the sample data.

The GitHub Pages build runs in your browser. Use fictional details only. One browser stores all demo roles, notes and photos. Messages and bookings stay there, and all payments are simulated. The Spring Boot build supports shared records and real sign-in with a separate MySQL deployment.

## Run locally

The packaged Windows release includes a runnable JAR. In a GitHub source checkout, follow **Build from source** first. Extract it before running. On Windows, open **Start-AutoCare.bat** or use a terminal in the extracted folder.

```sh
java -jar AutoCare.jar --spring.profiles.active=demo --server.port=8181
```

Open [AutoCare on this computer](http://127.0.0.1:8181/) with Java 21 or later installed. **Explore demo** offers all four views. Use **Switch demo role** to continue a visit. Select **Demo Mechanic** when assigning work to the sample Mechanic. Demo data persists in a local H2 file. The local shortcut is restricted to loopback, so keep the demo private. No card number or API key is needed.

## Try the advisor

From the home page, enter **amar bike start hocche na**. Select **ইঞ্জিন স্বাভাবিকভাবে ঘোরে**, then ask **খরচ কত?**. The suggested check changes from Battery check to Diagnostics. Review booking opens an editable estimate with the vehicle type and notes. Choosing a time and submitting the request is a separate step.

For an uncertain case, enter **amar gari te problem**, then **bujhte parchi na**. Use **Ask the workshop** to review and send a note. In the demo, switch to Manager → Support and assign the question to Demo Mechanic. Switch to Mechanic → Support to reply with an optional service. Return to Customer → Support to review the answer. A staff member must respond in the app. The chat cannot dispatch help.

The navy/lime and graphite/cyan themes work across screen sizes. Switch themes from the dashboard. To keep previous demo records, stop the old server, back up the entire data directory and copy it beside the new JAR before first launch. Flyway applies V2 automatically.

## Build from source

The checked-in browser bundle works with Maven alone. After frontend edits, rebuild it first. Use a JDK 21 toolchain, Maven 3.9 and Node 24 with npm for the full build.

```sh
cd frontend
npm ci
npm test
npm run build
cd ..
mvn clean package
java -jar target/AutoCare.jar --spring.profiles.active=demo --server.port=8181
```

To rebuild the GitHub Pages demo, run `npm run pages` inside frontend. Publish the docs folder from main. Only this build uses the browser demo adapter.

The root JAR belongs to the downloaded release. After rebuilding, run the new JAR in target or copy it to the root to update the Windows launcher.

## What each role can do

| Role | Main tasks |
| --- | --- |
| Customer | Register, maintain a garage, check symptoms, book or reschedule, add a calendar reminder, request a revised quote, approve work, review photos, simulate payment, download PDF invoices, rate visits and open support tickets |
| Mechanic | Clock in and out, see assigned jobs, answer assigned vehicle questions, record inspections, quote labour and parts, upload before/after photos and submit work for review |
| Manager | Accept requests, assign a mechanic, send work back or approve pickup, receive stock, issue coupons, answer or route questions, recommend services and review performance |
| Admin | All manager functions plus staff provisioning, access changes, spending and salary records, and the activity log |

## Deployment

The Docker build generates React assets and a Spring Boot JAR in one image. Use a **dedicated MySQL database**, the prod profile and HTTPS. Configure MYSQLHOST, MYSQLPORT, MYSQLDATABASE, MYSQLUSER and MYSQLPASSWORD via private service variables. Set ADMIN_EMAIL and a random ADMIN_PASSWORD of 16 or more characters for the first boot. Sign in, change the password, then remove the bootstrap variables. The bootstrap is skipped if accounts already exist. No demo staff or sample visits are loaded in prod. See the [deployment checklist](docs/DEPLOY-BN.md).

The repository includes a Dockerfile, Railway configuration, Flyway migration and health endpoint. Keep the JAR, local database and private variables out of Git. Run one app instance because sessions and sign-in limits are held in process. Restarting the server requires signing in again.

## Scope

This is a portfolio and teaching project. Prices are examples in whole BDT. Payment is simulated, salary entries are for accounting practice, and notifications appear inside AutoCare. The small on-device classifier recommends a service category from a limited English, Bangla and Banglish vocabulary. No cloud model or API key is used. Local suggestions are tentative. Chat text stays in the page until you submit the relevant notes with a workshop request or booking. It cannot check vehicle safety. Service times represent arrival slots and approximate durations. The QR code opens an access-controlled link. The vehicle artwork illustrates a category. Real before/after photos are stored in the database.

## Stack

Java 21 · Spring Boot · Spring Security · JDBC · Flyway · MySQL / H2 · React · Tailwind CSS · Lucide · Chart.js · qrcode.react · pdf-lib

Fonts are bundled locally with their licenses. Browser dependencies are pinned by frontend/package-lock.json. The hero illustrations were created for this project.
