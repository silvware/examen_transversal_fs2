# examen_transversal_FS2
Pagina web para el correspondiente examen de finales de semestre

Hecho por: silvware

Front-end realizado con: REACT
Back-end realizado con: Spring Boot (Java 17)

para hacer la DB relacional: MySQL

IDE utilizado: VSCodium

Propuesta sugerida a utilizar: Pasteleria Mil Sabores

## Autenticación

La API usa dos cookies `HttpOnly` en lugar de guardar tokens en `localStorage`:

- `acceso`: JWT de 15 minutos, enviado a toda la API.
- `refresco`: token opaco de 7 días, enviado solo a `/api/auth`. Se rota en cada renovación y se guarda hasheado en MySQL.

Las peticiones que modifican datos requieren el token CSRF de la cookie `XSRF-TOKEN` en la cabecera `X-XSRF-TOKEN`. El frontend lo hace automáticamente.

### Correo de verificación

Las cuentas nuevas deben verificar su correo antes de iniciar sesión. Para enviar correos reales con Gmail:

1. Copiar `backend/local.properties.example` como `backend/local.properties`.
2. Completar `spring.mail.username` y `spring.mail.password` con una cuenta de Gmail y una contraseña de aplicación.
3. Dejar `app.mail.enabled=true`.

Si `app.mail.enabled=false`, el backend no envía correos y escribe el enlace de verificación en su consola. Esto permite probar el flujo sin credenciales.

### Google

1. Crear un ID de cliente OAuth 2.0 de tipo "Aplicación web" en Google Cloud Console.
2. Agregar `http://localhost:8080/login/oauth2/code/google` como URI de redirección autorizado.
3. Completar `spring.security.oauth2.client.registration.google.*` en `backend/local.properties`.

El botón "Continuar con Google" aparece solo cuando esas credenciales existen. La primera vez se crea una cuenta `USER` ya verificada; si el correo ya existe, la identidad de Google se enlaza con esa cuenta.

### Pruebas

```powershell
cd backend
.\mvnw.cmd test

cd ..
npm.cmd test -- --watchAll=false
```

En Linux:

```bash
cd backend
./mvnw test

cd ..
npm test -- --watchAll=false
```

## Ejecutar en Arch Linux / VSCodium

La guía completa está en [RUNNING_ON_ARCH_LINUX.md](RUNNING_ON_ARCH_LINUX.md).

La demo usa la base de datos real del proyecto: MySQL/MariaDB en
`localhost:3306`, base `pasteleria`, usuario `pasteleria`.

```bash
sudo pacman -S --needed jdk17-openjdk nodejs npm mariadb
sudo mariadb-install-db --user=mysql --basedir=/usr --datadir=/var/lib/mysql
sudo systemctl enable --now mariadb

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

chmod +x backend/mvnw
chmod +x scripts/start-demo-linux.sh
npm ci
```

Backend:

```bash
cd backend
./mvnw spring-boot:run
```

Frontend, en otra terminal:

```bash
npm start
```

También se puede abrir la raíz del proyecto en VSCodium y usar
**Terminal → Run Task → Full stack: MySQL + frontend**, después de
iniciar MariaDB con **Database: start MariaDB**.

