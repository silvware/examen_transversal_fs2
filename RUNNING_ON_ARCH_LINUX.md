# Running the project on Arch Linux with VSCodium

This guide runs the real project database on Arch Linux: **MariaDB**
(MySQL-compatible), with Spring Boot and the React frontend started from
VSCodium.

There is no H2 demo database. H2 is used only by the automated tests and
is not part of the running application.

Open the **repository root** in VSCodium, not only the `backend` folder.
The Java extension finds `backend/pom.xml` automatically.

## 1. Install the tools

```bash
sudo pacman -S --needed jdk17-openjdk nodejs npm mariadb
```

VSCodium is assumed to be installed already. The Java home used by the
project configuration is:

```text
/usr/lib/jvm/java-17-openjdk
```

If `pacman` installed a different path, update `.vscode/settings.json`,
`.vscode/tasks.json`, and `.vscode/launch.json` with the real path from
`archlinux-java status`.

## 2. Initialize and start MariaDB

```bash
sudo mariadb-install-db --user=mysql --basedir=/usr --datadir=/var/lib/mysql
sudo systemctl enable --now mariadb
```

If the package already initialized `/var/lib/mysql`, skip
`mariadb-install-db`.

Create the database and the user expected by
`backend/src/main/resources/application.properties`:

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

Test the exact credentials the backend will use:

```bash
mariadb -u pasteleria -ppasteleria -h 127.0.0.1 -e "SELECT 1" pasteleria
```

### If you need MySQL 8 instead of MariaDB

MariaDB is the native Arch package and works with the MySQL connector.
If the demonstration must use Oracle MySQL specifically, run MySQL 8 in
a container and keep the same database, user, password, and port:

```bash
docker run --name pasteleria-mysql \
  -e MYSQL_DATABASE=pasteleria \
  -e MYSQL_USER=pasteleria \
  -e MYSQL_PASSWORD=pasteleria \
  -e MYSQL_ROOT_PASSWORD=root \
  -p 3306:3306 -d mysql:8
```

## 3. Open the project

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

## 4. One-time project setup

```bash
chmod +x backend/mvnw
chmod +x scripts/start-demo-linux.sh
npm ci
```

If `npm ci` reports that the lockfile is out of date, use `npm install`.

## 5. Run the project

### From VSCodium

1. **Terminal → Run Task → Database: start MariaDB** (only needed if the
   service is not already active).
2. **Terminal → Run Task → Backend: run (MySQL)**.
3. **Terminal → Run Task → Frontend: start**.

Or run **Full stack: MySQL + frontend**, which opens the backend and the
frontend in parallel. MariaDB must be running first.

### From a terminal

```bash
cd backend
./mvnw spring-boot:run
```

```bash
# another terminal, in the repository root
npm start
```

### One command for both

```bash
./scripts/start-demo-linux.sh
```

The script checks the `pasteleria` database connection, installs
frontend dependencies if `node_modules` is missing, starts the backend,
then starts the frontend. `Ctrl+C` stops both.

Open:

- Frontend: <http://localhost:3000>
- API check: <http://localhost:8080/api/productos>

On the first start, Hibernate creates the tables and the application
seeds the three products and `admin@pasteleria.cl` / `Admin1234`.

## 6. Run and debug from VSCodium

- **Run and Debug** panel → `Backend: MySQL` (F5).
- The configuration uses `backend` as the working directory.
- The Java extension needs the project imported before F5 works. If it
  is not ready, use the terminal task instead.

The task `Backend: test` runs the 33 back-end tests against in-memory H2;
that H2 is test-only and never used by the running demo.

`Frontend: test` runs the 73 front-end tests.

## 7. Monday checklist

1. Start MariaDB (`sudo systemctl start mariadb`).
2. Start `Backend: run (MySQL)` and wait for
   `Tomcat started on port 8080`.
3. Start `Frontend: start` and wait for
   `Compiled successfully` and `http://localhost:3000`.
4. Open `http://localhost:8080/api/productos`; it must return the three
   seeded products.
5. Log in as `admin@pasteleria.cl` / `Admin1234`, or register a normal
   account.
6. Add products to the cart, go to `#/pago`, pay with the Webpay mock or
   the test card `4111 1111 1111 1111`, expiry `12/30`, CVV `123`.
7. Confirm that the stock badge decreases and the receipt appears.

The MySQL/MariaDB data persists between runs. To reset the demonstration
database, stop the backend and recreate it:

```bash
sudo mariadb -e "
DROP DATABASE pasteleria;
CREATE DATABASE pasteleria
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
"
```

Start the backend again; the tables, products, and admin account are
created automatically.

## 8. Troubleshooting

| Symptom | Fix |
|---|---|
| `Connection refused` to 3306 | `sudo systemctl start mariadb`; check `systemctl status mariadb`. |
| `Access denied for user 'pasteleria'` | Recreate the users for `localhost` and `127.0.0.1` with the SQL above. |
| `Unknown database 'pasteleria'` | Create the database with the SQL above. |
| `Permission denied: ./mvnw` | `chmod +x backend/mvnw` (the tasks also run `chmod`). |
| `bad interpreter: /bin/sh^M` | `sed -i 's/\r$//' backend/mvnw`; `.gitattributes` keeps it LF in git. |
| Wrong Java | `archlinux-java status`; update the three `.vscode` files. |
| Port 8080 in use | Run `ss -ltnp` and look for 8080; stop the other process. |
| Port 3000 in use | Stop the other CRA process. |
| Frontend shows “No se pudo conectar” | Backend must be on 8080; CORS is fixed to `http://localhost:3000`. |
| `npm ci` lockfile error | `npm install` once, then use `npm ci` later. |
| VSCodium has no Java support | Install the Java extensions, or use the Maven tasks. |

## 9. Notes

- The running application uses MySQL/MariaDB only. H2 is a test
  dependency, not a demo database.
- The portable `.mysql` folder in the repository is Windows-only and is
  not used on Arch Linux.
- `backend/local.properties` is optional and gitignored. Keep Gmail and
  Google credentials there; never commit it.
- The default database credentials are development values
  (`pasteleria` / `pasteleria`). Do not reuse them in a public
  deployment.
- If you use Docker MySQL, keep the container running before starting
  the backend.
