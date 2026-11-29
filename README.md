# Backend - Ferretería Los Maestros

## 1. Identificación y alcance

| Campo | Detalle |
| --- | --- |
| **Proyecto** | Backend del proyecto semestral, Evaluación Parcial 3 (avance) |
| **Asignatura / Sección** | Desarrollo Fullstack II · Sección 005D |
| **Caso** | Ferretería Los Maestros: venta de productos de construcción y ferretería |
| **Integrantes** | Juan Jara · Matías Pizarro · Isahac Zapata |
| **Repositorio Frontend (React)** | https://github.com/21Century03/Ferreteria_React.git |

**Problema que resuelve.** El frontend de la Parcial 2 almacena el catálogo en `productos.js` y persiste los cambios en `localStorage`. Esto provoca que cada navegador mantenga una copia aislada, los datos se pierdan al limpiar el almacenamiento y no exista control de integridad. Este backend migra los datos a una base PostgreSQL real en Amazon RDS.

**Funcionalidades del backend:**

| Bloque | Alcance | Estado |
| --- | --- | --- |
| 1. Usuarios, autenticación y roles | Registro, inicio de sesión con JWT, perfil (`/me`), CRUD de usuarios y roles | En construcción |
| 2. Catálogo | CRUD de productos con control de permisos por rol | Diseñado (tabla creada) |
| 3. Solicitud (Compra / Pedido) | Creación, listado, detalle y actualización de estado. Regla de negocio: una compra no puede superar el stock disponible (HTTP 409). Cada cliente accede únicamente a sus registros | Diseñado (tablas creadas) |

## 2. Decisiones técnicas

| Componente | Elección | Justificación |
| --- | --- | --- |
| Lenguaje / Framework | **Node.js + Express 5** (módulos ES) | Unifica el lenguaje con el frontend para facilitar la lectura de código en todo el equipo. Express 5 propaga automáticamente al manejador de errores los fallos en funciones `async`. |
| Ejecución | **EC2 Ubuntu** | Elegido frente a Lambda para disponer de un servidor siempre activo, control total del entorno, sin arranques en frío ni límites de conexiones por invocación. Se utilizará **pm2** como gestor de procesos. |
| Motor de base de datos | **PostgreSQL en Amazon RDS** | Base relacional con soporte para PK, FK, UNIQUE, CHECK y transacciones. La instancia `ferreteria-bd` es privada: solo el grupo de seguridad de la EC2 tiene acceso al puerto 5432. |
| Acceso a datos | `pg` con **Pool** | Reutiliza conexiones abiertas y ejecuta consultas parametrizadas (`$1, $2`) para prevenir inyección SQL. |
| Variables de entorno | `dotenv` | Gestión de credenciales y secretos mediante `.env`, excluido del repositorio en `.gitignore`. |
| Validación | **zod** | Validación estricta de esquemas en el servidor para peticiones de entrada (registro, login). |
| Contraseñas | **bcrypt** | Hash seguro con costo 12. Ver [Sección 7](#7-seguridad). |
| Sesión | **jsonwebtoken** (JWT HS256) | Autenticación sin estado. Ver [Sección 7](#7-seguridad). |
| Seguridad HTTP | `helmet`, `cors`, `express-rate-limit` | Configuración de cabeceras HTTP seguras, restricción de origen CORS (`FRONTEND_URL`) y límite de intentos de inicio de sesión. |
| Documentación | `swagger-ui-express` + `swagger-jsdoc` | Especificación OpenAPI interactiva en `/api-docs`. |
| Pruebas | `vitest` + `supertest` | Pruebas de integración sobre los endpoints. |
| Desarrollo | `nodemon` | Reinicio automático del servidor en entorno local (`npm run dev`). |

## 3. Diseño de datos

- **Diagrama entidad-relación (Drive):** https://drive.google.com/drive/folders/14k1awwMiWDrTOaiwSGToN7Wu9MOXmKKS?usp=sharing
- **Ruta en Drive:** `Mi unidad / Fullstack II / Parcial 3 / Diagramas`
- **Acceso:** Compartido con permisos de lectura mediante enlace y habilitado para el docente.
- **Scripts de base de datos:** [`src/bd/schema.sql`](src/bd/schema.sql) (estructura) y [`src/bd/seed.sql`](src/bd/seed.sql) (datos iniciales: HM-001, HE-001, PI-001).

El diagrama corresponde a la estructura definida en `src/bd/schema.sql`:

```mermaid
erDiagram
    USUARIOS ||--o{ COMPRAS : "realiza (id_usuario)"
    USUARIOS ||--o{ COMPRAS : "correo"
    COMPRAS ||--|{ DETALLE_COMPRA : "contiene"
    PRODUCTOS ||--o{ DETALLE_COMPRA : "aparece_en"
    USUARIOS ||--o{ PRODUCTO_VISTO : "revisa"
    PRODUCTOS ||--o{ PRODUCTO_VISTO : "es_visto_en"

    USUARIOS {
        int id_usuario PK "IDENTITY"
        varchar correo UK "NOT NULL, minusculas"
        varchar nombre "NOT NULL"
        varchar telefono "NULL"
        varchar contrasenia_hash "NOT NULL"
        varchar rol "cliente | admin"
        boolean activo "DEFAULT TRUE"
    }
    PRODUCTOS {
        varchar codigo PK
        varchar nombre "NOT NULL"
        varchar categoria "NOT NULL"
        varchar subcategoria "NULL"
        varchar marca "NULL"
        varchar unidad "DEFAULT unidad"
        numeric precio_compra "CHECK >= 0"
        numeric precio_venta "CHECK > 0"
        int stock "CHECK >= 0"
        int stock_minimo "CHECK >= 0"
    }
    COMPRAS {
        int id_compra PK "IDENTITY"
        int id_usuario FK "NOT NULL"
        varchar correo FK "NOT NULL"
        timestamptz fecha "DEFAULT NOW()"
        numeric subtotal "CHECK >= 0"
        numeric envio "CHECK >= 0"
        numeric total "total = subtotal + envio"
        varchar metodo_envio "DEFAULT retiro"
    }
    DETALLE_COMPRA {
        int id_compra PK, FK
        varchar codigo PK, FK
        int cantidad "CHECK > 0"
        numeric precio_unitario "CHECK > 0"
    }
    PRODUCTO_VISTO {
        int id_usuario PK, FK
        varchar codigo PK, FK
        timestamptz visto_en "DEFAULT NOW()"
    }
```

**Tablas (5):** `usuarios`, `productos`, `compras`, `detalle_compra` y `producto_visto`.

**Relaciones:**

- **usuarios 1–N compras:** Un usuario realiza múltiples compras y cada compra pertenece a un único usuario. Actualmente `compras` referencia a `usuarios` mediante dos claves foráneas: `id_usuario` (`ON DELETE RESTRICT`) y `correo` (`ON UPDATE CASCADE ON DELETE RESTRICT` con índice `idx_compras_correo`). La segunda FK es redundante y está planificada para ser eliminada en la siguiente iteración.
- **compras 1–N detalle_compra:** Cada compra contiene una o más líneas de detalle.
- **productos 1–N detalle_compra:** Resuelve la relación N–M entre compras y productos mediante la clave primaria compuesta `(id_compra, codigo)`.
- **usuarios 1–N producto_visto y productos 1–N producto_visto:** Registra el historial de productos consultados por cada usuario mediante la clave primaria compuesta `(id_usuario, codigo)` y marca de tiempo `visto_en`.

**Restricciones relevantes:**

| Tabla | Restricción | Motivo |
| --- | --- | --- |
| `usuarios` | `id_usuario INT GENERATED ALWAYS AS IDENTITY` | Generación automática del identificador por el motor de base de datos. |
| `usuarios` | `correo` UNIQUE y `CHECK (correo = LOWER(correo))` | Normaliza los correos en minúsculas y evita registros duplicados. |
| `usuarios` | `contrasenia_hash` NOT NULL | Almacena exclusivamente el hash bcrypt, nunca texto plano. |
| `usuarios` | `rol` DEFAULT `'cliente'` y `CHECK (rol IN ('cliente','admin'))` | Restringe los valores válidos de rol y asigna `'cliente'` por defecto. |
| `usuarios` | `activo BOOLEAN DEFAULT TRUE` | Implementa borrado lógico en lugar de eliminación física. |
| `productos` | `codigo VARCHAR(30)` PK | Identificador de negocio del catálogo (ej. `HM-001`). |
| `productos` | `precio_compra CHECK (>= 0)` y `precio_venta CHECK (> 0)` | Previene costos negativos o precios de venta iguales a cero. |
| `productos` | `stock` y `stock_minimo` `CHECK (>= 0)` | Garantiza a nivel de base de datos que no exista inventario negativo. |
| `productos` | `unidad` DEFAULT `'unidad'` | Asigna unidad de medida estándar si no se especifica. |
| `compras` | `subtotal`, `envio`, `total` `CHECK (>= 0)` y `CHECK (total = subtotal + envio)` | Asegura la consistencia aritmética del total de la compra. |
| `compras` | `fecha TIMESTAMPTZ DEFAULT NOW()` | Asigna la fecha y hora exacta desde el servidor de base de datos. |
| `compras` | `metodo_envio VARCHAR(30) DEFAULT 'retiro'` | Define la modalidad de entrega asociada a la compra. |
| `compras` -> `usuarios` | `ON DELETE RESTRICT` | Impide eliminar usuarios con historial de compras asociado. |
| `detalle_compra` -> `compras` | `ON DELETE CASCADE` | Elimina las líneas de detalle si se elimina la cabecera de compra. |
| `detalle_compra` -> `productos` | `ON UPDATE CASCADE ON DELETE RESTRICT` | Protege productos vendidos contra eliminación y propaga cambios de código. |
| `detalle_compra` | `cantidad CHECK (> 0)`, `precio_unitario CHECK (> 0)` | Registra la cantidad exacta y el precio vigente al momento de la transacción. |
| `producto_visto` -> `usuarios` / `productos` | `ON DELETE CASCADE` | Depura el historial automáticamente si se elimina el usuario o el producto. |

Adicionalmente, [`src/bd/usuario.sql`](src/bd/usuario.sql) crea el usuario de aplicación `ferreteria_app` con privilegios mínimos (`CONNECT`, `USAGE`, `SELECT`, `INSERT`, `UPDATE`, `DELETE`), evitando que la API opere con el superusuario `postgres`.

## 4. Organización del backend

```text
src/
  server.js                            Punto de entrada; levanta el servidor en PORT y 0.0.0.0
  app.js                               Middlewares globales (helmet, cors, json), /health y manejo de errores
  config/db.js                         Configuración del Pool de PostgreSQL con SSL hacia RDS
  routes/authRoutes.js                 Rutas /register, /login, /me con validación zod y rate limit
  services/auhServices.js              Lógica de negocio: registro con hash, login con JWT y perfil
  repositories/usuariosRepository.js   Consultas SQL parametrizadas para usuarios
  midlewares/auth.js                   Verificación de JWT (autenticar) y control de roles (requerirRol)
  midlewares/validad.js                Validación del cuerpo de petición mediante esquemas zod
  midlewares/errores.js                Manejador centralizado de errores (AppError, HTTP 409, HTTP 500)
  utils/appError.js                    Clase personalizada de error con código de estado HTTP
  docs/swagger.js                      Configuración de Swagger (en desarrollo)
  bd/                                  Scripts SQL (schema.sql, seed.sql, usuario.sql) y crearAdmin.js
```

| Capa | Responsabilidad |
| --- | --- |
| Rutas | Definen los endpoints y encadenan middlewares de validación, autenticación y autorización. |
| Controladores | Gestionan la petición HTTP y la respuesta. Actualmente integrados en las rutas; se extraerán a `controllers/`. |
| Servicios | Contienen las reglas de negocio (unicidad de correo, cifrado de claves, emisión de tokens). |
| Repositorios | Ejecutan exclusivamente consultas SQL parametrizadas contra PostgreSQL. |
| Middlewares | Implementan autenticación JWT, validación de roles, validación de esquemas y captura de errores. |

**Distribución de responsabilidades del equipo:**

| Integrante | Módulo asignado |
| --- | --- |
| Juan Jara | Usuarios, autenticación y roles |
| Isahac Zapata | Catálogo de productos |
| Matías Pizarro | Compras/pedidos y control de stock |

## 5. Relación con el frontend

El frontend en React consumirá esta API mediante Axios utilizando la variable de entorno `VITE_API_URL` como URL base y enviando el token en la cabecera `Authorization: Bearer <token>`. La política CORS permite exclusivamente el origen definido en `FRONTEND_URL`.

| Vista del frontend | Endpoint asociado | Estado de integración |
| --- | --- | --- |
| Registro | `POST /api/auth/register` | Pendiente |
| Inicio de sesión | `POST /api/auth/login`, `GET /api/auth/me` | Pendiente |
| Catálogo | `GET /api/productos` | Pendiente |
| Carrito / Checkout | `POST /api/compras` | Pendiente |
| Historial de compras | `GET /api/compras` | Pendiente |
| Panel de administración | `/api/usuarios`, `/api/productos` | Pendiente |

## 6. API y documentación viva

**Swagger UI:** Se expondrá en `http://<IP-PUBLICA-EC2>:3000/api-docs`. Actualmente `src/docs/swagger.js` se encuentra en estructura base con documentación `@openapi` de referencia en `authRoutes.js`.

| Recurso | Método y ruta | Acceso | Códigos HTTP previstos | Estado |
| --- | --- | --- | --- | --- |
| Salud | `GET /health` (`SELECT 1`) | Público | 200 | Implementado |
| Autenticación | `POST /api/auth/register` | Público | 201, 400, 409 | Implementado (pendiente montar en `app.js`) |
| | `POST /api/auth/login` | Público | 200, 400, 401, 429 | Implementado (pendiente montar en `app.js`) |
| | `GET /api/auth/me` | Token | 200, 401 | Implementado (pendiente montar en `app.js`) |
| Usuarios | `GET /api/usuarios` | Admin | 200, 401, 403 | Pendiente |
| | `PUT/PATCH /api/usuarios/:id` | Propietario o Admin | 200, 400, 403, 404 | Pendiente |
| | `DELETE /api/usuarios/:id` | Admin | 204, 403, 404 | Pendiente |
| Productos | `GET/POST/PUT/DELETE /api/productos` | Lectura pública, escritura Admin | 200, 201, 400, 403, 404, 409 | Diseñado |
| Compras | `POST/GET /api/compras`, `GET /api/compras/:id` | Token | 201, 200, 403, 404, 409 | Diseñado |

## 7. Seguridad

**Diagrama de secuencia (Drive):** https://drive.google.com/drive/folders/14k1awwMiWDrTOaiwSGToN7Wu9MOXmKKS?usp=sharing

```mermaid
sequenceDiagram
  participant R as React
  participant A as API Express
  participant DB as PostgreSQL (RDS)
  R->>A: POST /api/auth/login {correo, password}
  A->>DB: SELECT usuario por correo
  A->>A: bcrypt.compare(password, contrasenia_hash)
  alt incorrecto o cuenta inactiva
    A-->>R: 401 "Credenciales incorrectas"
  else correcto
    A->>A: jwt.sign({rol}, JWT_SECRET, HS256, sub=correo, 1h, iss, aud)
    A-->>R: 200 {accessToken, tokenType, expiresIn}
  end
  R->>A: GET /api/auth/me Authorization: Bearer token
  A->>A: jwt.verify: firma, HS256, exp, iss, aud
  alt token ausente, alterado o vencido
    A-->>R: 401
  else válido
    A->>DB: SELECT perfil (sin hash)
    A-->>R: 200
  end
```

**Gestión de contraseñas.** Se almacenan utilizando **bcrypt con factor de costo 12**. El registro restringe la longitud de las contraseñas entre 8 y 72 caracteres (límite operativo de bytes en bcrypt). Las consultas de perfil excluyen explícitamente el campo `contrasenia_hash`.

**Flujo JWT.** Al autenticar un usuario se firma un token **HS256** utilizando `JWT_SECRET` con los siguientes claims:
- `sub`: correo electrónico del usuario
- `rol`: rol asignado en base de datos
- `exp`: expiración fijada en 1 hora
- `iss`: `ferreteria-api`
- `aud`: `ferreteria-web`

El middleware `autenticar` valida la firma, restringe el algoritmo a `HS256` (bloqueando ataques de tipo `alg: none`), y verifica expiración, emisor y audiencia.

**Control de acceso y permisos:**
- El rol se asigna exclusivamente en el servidor (`'cliente'` por defecto en el registro). El primer administrador se generará mediante el script `src/bd/crearAdmin.js`.
- Las rutas administrativas se protegen mediante `requerirRol('admin')`, retornando HTTP 403 ante permisos insuficientes.
- Validación de propiedad de recursos (prevención de OWASP API1: BOLA) planificada para evitar acceso horizontal entre usuarios.

**Vigencia y cierre de sesión:**
- Al expirar el token (1 hora), la API retorna HTTP 401 y el frontend redirige al inicio de sesión.
- El cierre de sesión elimina el token en el cliente. Como mejora futura se contempla un campo `version_token` en base de datos para invalidación en servidor.
- El endpoint `/me` verifica que el usuario mantenga el estado `activo = true`.

**Medidas adicionales y riesgos conocidos:**
- Límite de 10 intentos de login cada 15 minutos por dirección IP (`express-rate-limit`).
- Mensajes de error genéricos ante fallos de autenticación para evitar enumeración de usuarios.
- La conexión SSL hacia RDS utiliza actualmente `rejectUnauthorized: false`; se actualizará para validar el certificado raíz `global-bundle.pem` de AWS RDS.
- El servicio opera actualmente sobre HTTP en el puerto 3000; queda pendiente la configuración de HTTPS mediante proxy inverso.
- La contraseña de ejemplo en `src/bd/usuario.sql` debe ser reemplazada antes de su ejecución en producción.

**Referencias técnicas:**
- OWASP. *Password Storage Cheat Sheet*. https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP. *JSON Web Token Cheat Sheet*. https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html
- OWASP. *API1:2023 Broken Object Level Authorization*. https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/
- IETF. *RFC 7519: JSON Web Token*. https://datatracker.ietf.org/doc/html/rfc7519
- IETF. *RFC 8725: JWT Best Current Practices*. https://datatracker.ietf.org/doc/html/rfc8725
- Express. *Production Best Practices: Security*. https://expressjs.com/en/advanced/best-practice-security.html
- AWS. *Using SSL/TLS to encrypt a connection to a DB instance*. https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html

## 8. Ejecución y verificación en EC2

**Requisitos de infraestructura:**
- Instancia EC2 Ubuntu en la misma VPC que RDS con Node.js 24, npm, `git` y `postgresql-client`.
- Grupo de seguridad de EC2 con puertos TCP 22 y 3000 habilitados.
- Grupo de seguridad de RDS con puerto TCP 5432 abierto únicamente para el grupo de seguridad de la EC2.

**Variables de entorno (`.env`):**

| Variable | Descripción |
| --- | --- |
| `PORT` | Puerto de escucha del servidor (ej. `3000`) |
| `FRONTEND_URL` | Origen permitido por CORS (ej. `http://localhost:5173`) |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Parámetros de conexión a PostgreSQL en RDS (`DB_NAME=ferreteria`) |
| `JWT_SECRET` | Clave secreta aleatoria para firma de tokens |
| `JWT_ISSUER`, `JWT_AUDIENCE` | Identificadores de emisor y audiencia (`ferreteria-api`, `ferreteria-web`) |

**Despliegue y prueba básica:**

```bash
git clone https://github.com/Jotax33/BackendFerreteriaMaestros.git
cd BackendFerreteriaMaestros
npm install
nano .env
psql -h <endpoint-rds> -U postgres -d ferreteria -f src/bd/schema.sql
psql -h <endpoint-rds> -U postgres -d ferreteria -f src/bd/seed.sql
npm run dev
curl http://localhost:3000/health
```

**Matriz de pruebas:**

| Caso de prueba | Resultado esperado | Estado |
| --- | --- | --- |
| Conexión EC2 -> RDS vía `psql` | Conexión cifrada con TLS | Completado (laboratorio RDS) |
| Ejecución de `schema.sql` | Creación de las 5 tablas | Pendiente de verificación final |
| `GET /health` | HTTP 200 `{"estado":"ok"}` | Pendiente de verificación final |
| Registro de usuario (`POST /api/auth/register`) | HTTP 201, rol asignado `cliente` | Pendiente de montaje en `app.js` |
| Inicio de sesión válido (`POST /api/auth/login`) | HTTP 200 con token JWT | Pendiente de montaje en `app.js` |
| Inicio de sesión inválido | HTTP 401 con mensaje genérico | Pendiente de montaje en `app.js` |
| Consulta a `/me` sin token o token alterado | HTTP 401 | Pendiente de montaje en `app.js` |

**Casos pendientes de validación:** token expirado, rol insuficiente (HTTP 403), correo duplicado (HTTP 409), aislamiento de datos entre usuarios y validación de stock insuficiente en compras (HTTP 409).

## 9. Estado del avance

| Componente | Diseñado | Implementado | Probado |
| --- | --- | --- | --- |
| Infraestructura EC2 + RDS privada | Sí | Sí | Sí (laboratorio) |
| Modelo de datos (`schema.sql`) y diagrama ER | Sí | Sí | Pendiente |
| Pool de conexión y endpoint `/health` | Sí | Sí | Pendiente |
| Registro, login JWT y `/me` | Sí | En avance (falta montar rutas) | No |
| Middlewares de autenticación y roles | Sí | Sí | No |
| Manejo de errores uniforme | Sí | Sí | No |
| Gestión de usuarios (CRUD / desactivación) | Sí | No | No |
| CRUD de productos | Sí | No | No |
| Flujo de compras con validación de stock | Sí | No | No |
| Documentación Swagger | Sí | En avance | No |
| Script de creación de administrador | Sí | En avance | No |
| Gestión de procesos con pm2 en EC2 | Sí | No | No |

**Dificultades identificadas y correcciones planificadas:**
- Redundancia de claves foráneas en la tabla `compras` (`id_usuario` y `correo`); se simplificará manteniendo únicamente `id_usuario`.
- Detención del proceso Node al cerrar la sesión SSH en EC2; se resolverá ejecutando la aplicación mediante `pm2`.
- Sensibilidad a mayúsculas y minúsculas en rutas de importación dentro de Linux (`middlewares/validar.js` vs `midlewares/validad.js`, y `AppError.js` vs `appError.js`); requieren normalización antes de montar `authRoutes`.
- Reemplazo de la estructura preliminar de la tabla `productos` usada en laboratorio por la definición definitiva de `schema.sql`.

**Próximos pasos:**
1. Normalizar los nombres de archivos e imports y montar `app.use('/api/auth', authRoutes)` en `app.js`.
2. Completar la especificación Swagger en `src/docs/swagger.js` y el script `src/bd/crearAdmin.js`.
3. Implementar los endpoints de administración de usuarios.
4. Implementar el CRUD de productos.
5. Implementar el módulo de compras con transacciones SQL y validación de stock.
6. Configurar `pm2` en la instancia EC2.
7. Integrar los endpoints con el cliente React.