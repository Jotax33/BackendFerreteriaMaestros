# Backend - Ferretería Los Maestros

## 1. Identificación y alcance

| Campo | Detalle |
| --- | --- |
| **Proyecto** | Backend del proyecto semestral - Evaluación Final Transversal (EFT) |
| **Asignatura / Sección** | Desarrollo Fullstack II · Sección 005D |
| **Caso** | Ferretería Los Maestros: venta de productos de construcción y ferretería |
| **Integrantes** | Juan Jara · Matías Pizarro · Isahac Zapata |
| **Repositorio Frontend (React)** | https://github.com/21Century03/Ferreteria_React.git |

### Funcionalidades del backend

| Módulo | Alcance | Estado |
| --- | --- | --- |
| Autenticación | Registro, inicio de sesión y JWT | Implementado |
| Usuarios y roles | CRUD, perfiles, roles y desactivación | Implementado |
| Productos | CRUD, stock, precios y destacados | Implementado |
| Categorías | Creación, consulta, modificación y eliminación | Implementado |
| Carrito | Persistencia de productos y cantidades por usuario | Implementado |
| Compras | Registro de compras, comprobantes y validación de stock | Implementado |
| Pedidos | Consulta y actualización de estados | Implementado |
| Cuenta corriente | Límites de crédito, validación y registro de pagos | Implementado |
| Despacho | Validación de dirección y comunas con cobertura | Implementado |
| Reportes | Ventas, compras por cliente, productos más vendidos y stock crítico | Implementado |
| Contacto | Recepción y almacenamiento de mensajes | Implementado |
| Pruebas | Pruebas automatizadas de integración con cobertura | Implementado |

**Funcionalidades del backend:**

| Bloque | Alcance | Estado |
| --- | --- | --- |
| 1. Usuarios, autenticación y roles | Registro, inicio de sesión con JWT, perfil (`/me`), CRUD de usuarios y roles | En construcción |
| 2. Catálogo | CRUD de productos con control de permisos por rol | Diseñado (tabla creada) |
| 3. Solicitud (Compra / Pedido) | Creación, listado, detalle y actualización de estado. Regla de negocio: una compra no puede superar el stock disponible (HTTP 409). Cada cliente accede únicamente a sus registros | Diseñado (tablas creadas) |

## 2. Decisiones técnicas

| Componente | Tecnología | Función |
| --- | --- | --- |
| Backend | Node.js + Express 5 | Desarrollo de la API REST mediante módulos ES |
| Infraestructura | AWS EC2 Ubuntu | Alojamiento del servidor |
| Base de datos | PostgreSQL en Amazon RDS | Persistencia e integridad de los datos |
| Acceso a datos | pg y Pool | Conexiones reutilizables y consultas SQL parametrizadas |
| Variables de entorno | dotenv | Configuración de credenciales y parámetros |
| Validaciones | Middlewares personalizados | Validación de datos ingresados y parámetros |
| Contraseñas | bcrypt | Almacenamiento de contraseñas mediante hash con factor de costo 10 |
| Autenticación | jsonwebtoken | Generación y verificación de JWT mediante HS256 |
| Seguridad HTTP | Helmet, CORS y express-rate-limit | Cabeceras HTTP, control de orígenes y límite de peticiones |
| Documentación | Swagger y OpenAPI | Documentación interactiva de endpoints |
| Pruebas | Vitest y Supertest | Pruebas automatizadas de integración |
| Base de datos de pruebas | PGlite | Entorno PostgreSQL embebido y aislado |
| Cobertura | V8 Coverage | Medición e informes de cobertura |
| Desarrollo | Nodemon | Reinicio automático durante el desarrollo |
| Gestión de procesos | PM2 | Configuración para mantener la API en ejecución |

## 3. Diseño de datos

La aplicación utiliza PostgreSQL como motor de base de datos relacional. El modelo incorpora claves primarias, claves foráneas, restricciones y transacciones para garantizar la consistencia de la información.

### Tablas principales

| Tabla | Responsabilidad |
| --- | --- |
| `roles` | Almacena los roles del sistema |
| `usuarios` | Datos personales, autenticación y configuración de crédito |
| `productos` | Información comercial, precios, inventario y destacados |
| `categorias` | Administración de categorías de productos |
| `carrito_item` | Productos agregados al carrito de cada usuario |
| `compras` | Cabecera de compras, totales, despacho, pago y estado |
| `detalle_compra` | Productos, cantidades y precios de cada compra |
| `producto_visto` | Historial de productos consultados por los usuarios |
| `mensajes_contacto` | Mensajes recibidos desde el formulario de contacto |

### Modelo entidad-relación

```mermaid
erDiagram
    ROLES ||--o{ USUARIOS : asigna
    USUARIOS ||--o{ CARRITO_ITEM : contiene
    PRODUCTOS ||--o{ CARRITO_ITEM : incorpora
    USUARIOS ||--o{ COMPRAS : realiza
    COMPRAS ||--|{ DETALLE_COMPRA : contiene
    PRODUCTOS ||--o{ DETALLE_COMPRA : incluye
    USUARIOS ||--o{ PRODUCTO_VISTO : consulta
    PRODUCTOS ||--o{ PRODUCTO_VISTO : registra

    CATEGORIAS {
        int id PK
        varchar nombre
    }

    MENSAJES_CONTACTO {
        int id PK
        varchar nombre
        varchar email
        text mensaje
    }
```

Las categorías se relacionan con los productos mediante su nombre almacenado en `productos.categoria`.

### Roles del sistema

| ID | Rol |
| --- | --- |
| 1 | Administrador |
| 2 | Vendedor |
| 3 | Contratista |
| 4 | Cliente registrado |

### Reglas de negocio

- El stock disponible no puede ser negativo.
- Una compra no puede superar el stock disponible.
- Los correos electrónicos de usuarios deben ser únicos.
- La cuenta corriente debe estar habilitada para realizar compras a crédito.
- El total de la compra incluye subtotal, IVA y costo de envío.
- El despacho requiere una dirección y una comuna habilitada.
- Las operaciones de compra utilizan transacciones SQL.
- La cancelación de pedidos contempla la devolución de stock según las condiciones del sistema.

### Scripts de base de datos

- `src/bd/crear_roles_usuarios.sql`: estructura de roles y usuarios.
- `src/bd/migracion_roles_usuarios.sql`: actualización de roles y usuarios.
- `src/bd/carrito_compras.sql`: estructura del carrito, compras y productos vistos.
- `src/bd/migracion_eft.sql`: incorporación de pedidos, categorías, cuenta corriente y contacto.
- `catalogo_productos.sql`: catálogo de productos de la ferretería.
- `src/bd/crearAdmin.js`: script para la creación del administrador.
- `src/bd/schema.sql`: esquema inicial correspondiente a una versión anterior del proyecto.

## 4. Organización del backend

El backend mantiene una arquitectura organizada en rutas, repositorios, middlewares, configuración y utilidades.

```text
src/
├── bd/                 Scripts SQL, migraciones y creación de administrador
├── config/
│   ├── db.js           Conexión a PostgreSQL
│   └── jwt.js          Generación y validación de JWT
├── docs/
│   └── swagger.js      Configuración de Swagger y OpenAPI
├── midlewares/
│   ├── auth.js         Autenticación y autorización
│   ├── errores.js      Manejo centralizado de errores
│   └── validad.js      Validaciones de peticiones
├── repositories/       Consultas SQL y transacciones
├── routes/             Endpoints de la API REST
├── test/
│   ├── helpers/        Base de datos aislada y datos de prueba
│   └── setup.js        Configuración del entorno de pruebas
├── utils/              Funciones auxiliares y constantes
├── app.js              Configuración general de Express y rutas
└── server.js           Inicio del servidor HTTP

vitest.config.js        Configuración de Vitest y cobertura
ecosystem.config.cjs    Configuración del gestor PM2
```

### Responsabilidades de las capas

| Capa | Responsabilidad |
| --- | --- |
| Rutas | Reciben las peticiones HTTP y aplican las reglas correspondientes |
| Repositorios | Ejecutan consultas parametrizadas y transacciones SQL |
| Middlewares | Validan datos, tokens, roles y permisos |
| Configuración | Gestiona las conexiones y configuración de seguridad |
| Utilidades | Contienen funciones reutilizables y constantes |
| Pruebas | Verifican el comportamiento de los endpoints y las reglas de negocio |

## 5. Relación con el frontend

El frontend desarrollado en React se comunica con el backend mediante Axios y consume los endpoints versionados de la API REST.

La URL base se configura mediante la variable de entorno `VITE_API_URL`. Las peticiones protegidas incorporan el token JWT mediante la cabecera `Authorization: Bearer`.

| Funcionalidad | Endpoint principal | Integración |
| --- | --- | --- |
| Registro | POST /api/v1/auth/register | Implementada |
| Inicio de sesión | POST /api/v1/auth/login | Implementada |
| Perfil | GET /api/v1/auth/me | Implementada |
| Catálogo | GET /api/v1/productos | Implementada |
| Categorías | GET /api/v1/categorias | Implementada |
| Carrito | /api/v1/carrito | Implementada |
| Compras | POST /api/v1/compras | Implementada |
| Historial de compras | GET /api/v1/compras | Implementada |
| Gestión de pedidos | GET /api/v1/compras/gestion | Implementada |
| Cuenta corriente | /api/v1/cuenta-corriente | Implementada |
| Reportes | /api/v1/reportes | Implementada |
| Contacto | POST /api/v1/contacto | Implementada |
| Productos vistos | /api/v1/vistos | Implementada |

## 6. API y documentación

La API cuenta con documentación interactiva mediante Swagger UI y OpenAPI 3.0.

### Swagger UI

Una vez iniciado el backend, la documentación está disponible en:

http://localhost:3000/api-docs

En el entorno desplegado, utilizar la dirección correspondiente al servidor backend.

### Endpoints principales

| Método | Endpoint | Acceso |
| --- | --- | --- |
| GET | /health | Público |
| POST | /api/v1/auth/register | Público |
| POST | /api/v1/auth/login | Público |
| GET | /api/v1/auth/me | Autenticado |
| GET / POST | /api/v1/usuarios | Administrador |
| GET / PUT | /api/v1/usuarios/:id | Propietario o administrador |
| PATCH | /api/v1/usuarios/:id/rol | Administrador |
| DELETE | /api/v1/usuarios/:id | Administrador |
| GET | /api/v1/productos | Público |
| GET | /api/v1/productos/:codigo | Público |
| POST | /api/v1/productos | Administrador |
| PUT / DELETE | /api/v1/productos/:codigo | Administrador |
| GET | /api/v1/categorias | Público |
| POST | /api/v1/categorias | Administrador |
| PUT / DELETE | /api/v1/categorias/:id | Administrador |
| GET | /api/v1/carrito | Autenticado |
| POST | /api/v1/carrito/items | Autenticado |
| PATCH / DELETE | /api/v1/carrito/items/:codigo | Autenticado |
| PATCH | /api/v1/carrito/items/:codigo/envio | Autenticado |
| DELETE | /api/v1/carrito | Autenticado |
| GET / POST | /api/v1/compras | Autenticado |
| GET | /api/v1/compras/cobertura | Autenticado |
| GET | /api/v1/compras/gestion | Administrador o vendedor |
| GET | /api/v1/compras/:id | Propietario o personal autorizado |
| GET | /api/v1/compras/usuario/:idUsuario | Administrador |
| PATCH | /api/v1/compras/:id/estado | Administrador o vendedor |
| GET | /api/v1/cuenta-corriente/mi | Autenticado |
| GET | /api/v1/cuenta-corriente | Administrador |
| PATCH | /api/v1/cuenta-corriente/:id | Administrador |
| POST | /api/v1/cuenta-corriente/:id/pago | Administrador |
| GET | /api/v1/reportes/ventas | Administrador |
| GET | /api/v1/reportes/mas-vendidos | Administrador |
| GET | /api/v1/reportes/compras-por-cliente | Administrador |
| GET | /api/v1/reportes/criticos | Administrador |
| POST | /api/v1/contacto | Público |
| GET | /api/v1/contacto | Administrador |
| GET | /api/v1/vistos | Autenticado |
| POST | /api/v1/vistos/:codigo | Autenticado |

Los endpoints utilizan códigos de respuesta HTTP para informar el resultado de cada operación, incluyendo errores de validación, autenticación, autorización y conflictos de negocio.

## 7. Seguridad

### Gestión de contraseñas

Las contraseñas se almacenan mediante bcrypt utilizando un factor de costo 10. Los endpoints de consulta de perfiles no incluyen el hash de la contraseña.

### Autenticación JWT

- Algoritmo de firma HS256.
- Duración del token de 4 horas.
- Identificador del usuario almacenado en el claim `sub`.
- Verificación de firma y expiración.
- Validación de emisor y audiencia cuando están configurados.
- Consulta del usuario y su rol en la base de datos en cada petición protegida.

### Flujo de autenticación

```mermaid
sequenceDiagram
    participant F as Frontend React
    participant B as API Express
    participant DB as PostgreSQL

    F->>B: POST /api/v1/auth/login
    B->>DB: Consultar usuario
    DB-->>B: Datos del usuario
    B->>B: Validar contraseña con bcrypt
    alt Credenciales válidas y cuenta activa
        B-->>F: HTTP 200 y token JWT
    else Autenticación incorrecta
        B-->>F: HTTP 401
    end
    F->>B: Petición con Authorization Bearer
    B->>B: Verificar JWT
    B->>DB: Consultar usuario activo y rol actual
    B-->>F: Respuesta según permisos
```

### Control de acceso

- Los usuarios registrados públicamente reciben el rol Cliente registrado.
- El administrador puede gestionar usuarios y permisos.
- Los administradores utilizan correos del dominio `@maestros.cl`.
- Se restringe la modificación de perfiles de otros usuarios.
- Los pedidos se gestionan mediante los roles Administrador y Vendedor.
- Los clientes solo pueden acceder a sus propias compras y carritos.
- Los permisos se comprueban en el backend y no únicamente en el frontend.

### Otras medidas implementadas

- Consultas SQL parametrizadas.
- Validación de datos de entrada.
- Configuración de CORS mediante `FRONTEND_URL`.
- Cabeceras HTTP mediante Helmet.
- Limitación de peticiones mediante express-rate-limit.
- Manejo centralizado de errores.
- Transacciones SQL para compras y actualización de stock.
- Variables de entorno para credenciales y secretos.
- Soporte para SSL hacia Amazon RDS mediante `DB_SSL=true` y validación del certificado `global-bundle.pem`.

### Mejoras futuras

- Configuración de HTTPS en el entorno público.
- Implementación de revocación de tokens en el servidor.
- Revisión y actualización periódica de dependencias.

## 8. Ejecución y despliegue

### Requisitos previos

- Node.js 24 LTS compatible con las dependencias del proyecto.
- npm.
- Base de datos PostgreSQL con la estructura actualizada del sistema.
- Configuración de acceso entre AWS EC2 y Amazon RDS.

### Instalación

```bash
git clone https://github.com/Jotax33/BackendFerreteriaMaestros.git
cd BackendFerreteriaMaestros
npm ci
```

### Variables de entorno

Crear un archivo `.env` en la raíz del proyecto.

| Variable | Descripción |
| --- | --- |
| PORT | Puerto del servidor |
| FRONTEND_URL | Orígenes autorizados mediante CORS |
| DB_HOST | Dirección del servidor PostgreSQL |
| DB_PORT | Puerto de PostgreSQL |
| DB_NAME | Nombre de la base de datos |
| DB_USER | Usuario de conexión |
| DB_PASSWORD | Contraseña de conexión |
| DB_SSL | Habilita la conexión mediante SSL |
| JWT_SECRET | Secreto de firma de JWT |
| JWT_ISSUER | Emisor del token |
| JWT_AUDIENCE | Audiencia del token |

Las credenciales reales no deben publicarse en el repositorio.

### Ejecución en desarrollo

```bash
npm run dev
```

### Ejecución en producción

```bash
npm start
```

### Ejecución mediante PM2

Con PM2 instalado:

```bash
pm2 start ecosystem.config.cjs
pm2 status
pm2 save
```

### Verificación del servidor

```bash
curl http://localhost:3000/health
```

Respuesta esperada:

```json
{
  "estado": "ok"
}
```

## 9. Pruebas automatizadas y cobertura

Las pruebas del backend fueron desarrolladas utilizando Vitest y Supertest.

Para evitar modificaciones en la base de datos de producción, se utiliza PGlite como una base PostgreSQL embebida y aislada. El entorno de pruebas ejecuta los scripts de creación de tablas y migraciones necesarios para evaluar las funcionalidades del sistema.

No es necesario mantener el servidor backend ni Amazon RDS en ejecución para realizar estas pruebas.

### Ejecutar todas las pruebas

```bash
npm test
```

### Ejecutar pruebas en modo interactivo

```bash
npm run test:watch
```

### Ejecutar pruebas con cobertura

```bash
npm run test:cov
```

### Resultados de las pruebas

| Archivo | Pruebas aprobadas |
| --- | ---: |
| `usuarios.test.js` | 21 |
| `carrito-cuenta.test.js` | 13 |
| `contacto-productos.test.js` | 12 |
| `compras-categorias-reportes.test.js` | 10 |
| `seguridad-vistos.test.js` | 7 |
| **Total** | **63** |

### Resultados de cobertura

| Indicador | Cobertura |
| --- | ---: |
| Sentencias | 92,12 % |
| Ramas | 82,37 % |
| Funciones | 100 % |
| Líneas | 94,52 % |

### Funcionalidades evaluadas

- Registro e inicio de sesión.
- Validación de usuarios y roles.
- Seguridad de endpoints.
- Administración de productos.
- Gestión de categorías.
- Operaciones del carrito.
- Validación de stock.
- Compras y transacciones.
- Cuenta corriente.
- Gestión y cancelación de pedidos.
- Reportes.
- Formulario de contacto.
- Historial de productos vistos.

### Informe de cobertura

Después de ejecutar las pruebas, el informe se genera en:

`coverage/index.html`

La carpeta `coverage/` se encuentra excluida del control de versiones mediante `.gitignore`.

### Distribución de responsabilidades del equipo

| Integrante | Módulo asignado inicialmente |
| --- | --- |
| Juan Jara | Usuarios, autenticación y roles |
| Isahac Zapata | Catálogo de productos |
| Matías Pizarro | Compras, pedidos y control de stock |

## 10. Estado final del proyecto

El proyecto Ferretería Los Maestros cuenta con una aplicación frontend desarrollada en React, integrada con un backend REST desarrollado en Express y una base de datos PostgreSQL.

La solución incorpora autenticación, autorización mediante roles, gestión de productos, categorías, carrito de compras, pedidos, cuenta corriente, reportes y validación de stock.

Ambos proyectos cuentan con pruebas automatizadas e informes de cobertura que permiten verificar el funcionamiento de las funcionalidades implementadas.
### Documentación complementaria
| GoogleDrive     : | https://drive.google.com/file/d/1J4wp9V9Yks60cIAfpRyrjFmx8pJx2Hxu/view?usp=sharing | Video ETF
| GoogleDrive     : | https://drive.google.com/drive/folders/1QQqW365clmMUFIEWIqPQRQM4gOW2Atwf?usp=sharing | Carpeta ETF
| GitHub Frontend : https://github.com/21Century03/Ferreteria_React|
| GitHub Backend  : https://github.com/Jotax33/BackendFerreteriaMaestros|
