# Running the project on Arch Linux with VSCodium

This guide is for the Monday demo on the Arch Linux machine. It uses the
H2 demo profile, so **MySQL is not required**. A MySQL/MariaDB option is
included for full parity.

Open the **repository root** in VSCodium, not only the `backend` folder.
The Java extension finds `backend/pom.xml` automatically.

## 1. Install the tools

```bash
sudo pacman -S --needed jdk17-openjdk nodejs npm
```

Optional, only for the MySQL path:

```bash
sudo pacman -S --needed mariadb
```

VSCodium is assumed to be installed already. The Java home used by the
project configuration is:

```text
/usr/lib/jvm/java-17-openjdk
```

If `pacman` installed a different path, update `.vscode/settings.json`,
`.vscode/tasks.json`, and `.vscode/launch.json` with the real path from
`archlinux-java status`.

## 2. Open the project

```bash
cd /ruta/al/examen_transversal_fs2
codium .
```

Install the recommended extensions from the Extensions panel. On
VSCodium the marketplace is Open VSX; if the Spring extensions are not
available, `redhat.java`, `vscjava.vscode-java-debug`, and
`vscjava.vscode-maven` are enough. The tasks work even without the Java
extension because they call Maven directly.

Wait until the Java language server finishes importing the Maven project
(“Java: Ready” in the status bar).

## 3. One-time setup

```bash
chmod +x backend/mvnw
chmod +x scripts/start-demo-linux.sh
npm ci
```

If `npm ci` reports that the lockfile is out of date, use `npm install`.

## 4. Fast path: H2 demo, no database server

### From VSCodium

Run the task:

```text
Terminal → Run Task → Backend: run (H2 demo)
```

and, in a second terminal, the task:

```text
Terminal → Run Task → Frontend: start
```

The combined task **Full stack: H2 demo + frontend** opens both.

### From a terminal

```bash
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=demo
```

```bash
# another terminal, in the repository root
npm start
```

### One command for both

```bash
./scripts/start-demo-linux.sh
```

The script installs frontend dependencies if `node_modules` is missing,
starts the backend, then starts the frontend. `Ctrl+C` stops both.

### What the demo profile does

- Uses H2 in `backend/data/pasteleria.mv.db`.
- Keeps the same catalog, admin account, authentication, cookies, CSRF,
  image uploads, cart, payment mockup, and stock reduction.
- Disables real email sending (`app.mail.enabled=false`). A new
  registration still requires verification, but the link is printed in
  the backend terminal instead of being sent.
- Seeds the three products and `admin@pasteleria.cl` / `Admin1234` on
  the first start.
- Persists data across restarts. To start clean, stop the backend and
  delete `backend/data/pasteleria.mv.db` (or the whole `backend/data`
  folder except `.gitkeep`).

Open:

- Frontend: <http://localhost:3000>
- API check: <http://localhost:8080/api/productos>

## 5. Full path: MariaDB / MySQL

Arch provides MariaDB, which is compatible with the MySQL connector.

```bash
sudo mariadb-install-db --user=mysql --basedir=/usr --datadir=/var/lib/mysql
sudo systemctl enable --now mariadb
```

If the database was already initialized by the package, skip
`mariadb-install-db`.

Create the database and user used by `application.properties`:

```bash
sudo mariadb -e "
CREATE DATABASE IF NOT EXISTS pasteleria
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'pasteleria'@'localhost'
  IDENTIFIED BY 'pasteleria';
CREATE USER IF NOT EXISTS 'pasteleria'@'127.0.0.1'
  IDENTIFIED BY 'pasteleria';
GRANT ALL PRIVILEGES ON pasteleria.* TO 'pasteleria'@'localhost';
GRANT ALL PRIVILEGES ON pasteleria.* TO 'pasteleria'@'127.0.0.1';
FLUSH PRIVILEGES;
"
```

Test the login:

```bash
mariadb -u pasteleria -ppasteleria -e "SELECT 1" pasteleria
```

Then run **Backend: run (MySQL)** or:

```bash
cd backend
./mvnw spring-boot:run
```

The portable `.mysql` folder in the repository is Windows-only and is not
used on Arch Linux.

## 6. Run and debug from VSCodium

- **Run and Debug** panel → `Backend: H2 demo` (F5) for the no-MySQL
  demo.
- `Backend: MySQL` for the database path.
- Both configurations use `backend` as the working directory, so the H2
  file is created in `backend/data`.
- The Java extension needs the project imported before F5 works. If it
  is not ready, use the terminal task instead.

The task `Backend: test` runs the 33 back-end tests. `Frontend: test`
runs the 73 front-end tests.

## 7. Monday checklist

1. Start `Backend: run (H2 demo)` and wait for
   `Tomcat started on port 8080`.
2. Start `Frontend: start` and wait for
   `Compiled successfully` and `http://localhost:3000`.
3. Open `http://localhost:8080/api/productos`; it must return the three
   seeded products.
4. Open the site, log in as `admin@pasteleria.cl` / `Admin1234`, or
   register a normal account.
5. Add products to the cart, go to `#/pago`, pay with the Webpay mock or
   the test card `4111 1111 1111 1111`, expiry `12/30`, CVV `123`.
6. Confirm that the stock badge decreases and the receipt appears.

If the demo data looks altered from earlier tests, stop the backend and
delete `backend/data/pasteleria.mv.db` before starting again.

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| `Permission denied: ./mvnw` | `chmod +x backend/mvnw` (the tasks also run `chmod`). |
| `bad interpreter: /bin/sh^M` | The wrapper has Windows line endings. Run `sed -i 's/\r$//' backend/mvnw` or `dos2unix backend/mvnw`. `.gitattributes` keeps it LF in git. |
| `JAVA_HOME` or wrong Java | `archlinux-java status`; set the path in `.vscode` files. `java -version` must be 17 or newer. |
| Port 8080 in use | `ss -ltnp \| grep 8080`, stop the other process, or change `server.port`. |
| Port 3000 in use | Stop the other CRA process; `npm start` asks to use another port only interactively. |
| H2 “Database may be already in use” | Another backend is running against `backend/data`. Stop it before starting a second one. |
| H2 file not found | Start the backend from `backend/` (the tasks and launch config do this). |
| MariaDB access denied | Recreate the user with the SQL above; root uses `sudo mariadb`. |
| Frontend shows “No se pudo conectar” | The backend must be on `http://localhost:8080`; CORS is fixed to `http://localhost:3000`. |
| `npm ci` lockfile error | `npm install` once, then use `npm ci` later. |
| VSCodium has no Java support | Install the Java extensions, or use the Maven tasks; Maven works from the terminal. |

## 9. Notes

- The H2 profile is for the demo and for machines without MySQL. The
  default profile still uses MySQL.
- H2 is included in the runtime jar so the same build can start either
  profile from VSCodium. This adds a few megabytes to the jar; the
  default MySQL path does not open H2.
- `backend/local.properties` is optional and gitignored. Keep Gmail and
  Google credentials there; never commit it.
- Do not delete `backend/data/.gitkeep`; it keeps the data directory
  present after a clone.
