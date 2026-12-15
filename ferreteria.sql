--
-- PostgreSQL database dump
--

\restrict 7uuC6ICiFXFrJYwodGMmOJddgotHizRV3qZF1MX08WqvxaxQ7JkE4AAjRxp7rAo

-- Dumped from database version 18.3
-- Dumped by pg_dump version 18.7 (Ubuntu 18.7-0ubuntu0.26.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.usuarios DROP CONSTRAINT IF EXISTS usuarios_rol_id_fkey;
ALTER TABLE IF EXISTS ONLY public.producto_visto DROP CONSTRAINT IF EXISTS producto_visto_id_usuario_fkey;
ALTER TABLE IF EXISTS ONLY public.producto_visto DROP CONSTRAINT IF EXISTS producto_visto_codigo_fkey;
ALTER TABLE IF EXISTS ONLY public.detalle_compra DROP CONSTRAINT IF EXISTS detalle_compra_id_compra_fkey;
ALTER TABLE IF EXISTS ONLY public.detalle_compra DROP CONSTRAINT IF EXISTS detalle_compra_codigo_fkey;
ALTER TABLE IF EXISTS ONLY public.compras DROP CONSTRAINT IF EXISTS compras_id_usuario_fkey;
ALTER TABLE IF EXISTS ONLY public.carrito_item DROP CONSTRAINT IF EXISTS carrito_item_id_usuario_fkey;
ALTER TABLE IF EXISTS ONLY public.carrito_item DROP CONSTRAINT IF EXISTS carrito_item_codigo_fkey;
DROP INDEX IF EXISTS public.idx_compras_usuario;
ALTER TABLE IF EXISTS ONLY public.usuarios DROP CONSTRAINT IF EXISTS usuarios_pkey;
ALTER TABLE IF EXISTS ONLY public.usuarios DROP CONSTRAINT IF EXISTS usuarios_email_key;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS roles_pkey;
ALTER TABLE IF EXISTS ONLY public.roles DROP CONSTRAINT IF EXISTS roles_nombre_key;
ALTER TABLE IF EXISTS ONLY public.productos DROP CONSTRAINT IF EXISTS productos_pkey;
ALTER TABLE IF EXISTS ONLY public.producto_visto DROP CONSTRAINT IF EXISTS producto_visto_pkey;
ALTER TABLE IF EXISTS ONLY public.mensajes_contacto DROP CONSTRAINT IF EXISTS mensajes_contacto_pkey;
ALTER TABLE IF EXISTS ONLY public.detalle_compra DROP CONSTRAINT IF EXISTS detalle_compra_pkey;
ALTER TABLE IF EXISTS ONLY public.compras DROP CONSTRAINT IF EXISTS compras_pkey;
ALTER TABLE IF EXISTS public.compras DROP CONSTRAINT IF EXISTS chk_despacho_dir;
ALTER TABLE IF EXISTS public.usuarios DROP CONSTRAINT IF EXISTS chk_admin_dominio;
ALTER TABLE IF EXISTS ONLY public.categorias DROP CONSTRAINT IF EXISTS categorias_pkey;
ALTER TABLE IF EXISTS ONLY public.categorias DROP CONSTRAINT IF EXISTS categorias_nombre_key;
ALTER TABLE IF EXISTS ONLY public.carrito_item DROP CONSTRAINT IF EXISTS carrito_item_pkey;
ALTER TABLE IF EXISTS public.usuarios ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.roles ALTER COLUMN id DROP DEFAULT;
DROP SEQUENCE IF EXISTS public.usuarios_id_seq;
DROP TABLE IF EXISTS public.usuarios;
DROP SEQUENCE IF EXISTS public.roles_id_seq;
DROP TABLE IF EXISTS public.roles;
DROP TABLE IF EXISTS public.productos;
DROP TABLE IF EXISTS public.producto_visto;
DROP TABLE IF EXISTS public.mensajes_contacto;
DROP TABLE IF EXISTS public.detalle_compra;
DROP TABLE IF EXISTS public.compras;
DROP TABLE IF EXISTS public.categorias;
DROP TABLE IF EXISTS public.carrito_item;
SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: carrito_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.carrito_item (
    id_usuario integer NOT NULL,
    codigo character varying(30) NOT NULL,
    cantidad integer NOT NULL,
    metodo_envio character varying(30) DEFAULT 'retiro'::character varying NOT NULL,
    CONSTRAINT carrito_item_cantidad_check CHECK ((cantidad > 0)),
    CONSTRAINT carrito_item_metodo_envio_check CHECK (((metodo_envio)::text = ANY ((ARRAY['retiro'::character varying, 'despacho'::character varying])::text[])))
);


--
-- Name: categorias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categorias (
    id smallint NOT NULL,
    nombre character varying(80) NOT NULL
);


--
-- Name: categorias_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.categorias ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.categorias_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: compras; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.compras (
    id_compra integer NOT NULL,
    id_usuario integer NOT NULL,
    fecha timestamp with time zone DEFAULT now() NOT NULL,
    subtotal numeric(12,2) NOT NULL,
    iva numeric(12,2) NOT NULL,
    envio numeric(12,2) DEFAULT 0 NOT NULL,
    total numeric(12,2) NOT NULL,
    metodo_envio character varying(30) DEFAULT 'retiro'::character varying NOT NULL,
    estado character varying(20) DEFAULT 'recibido'::character varying NOT NULL,
    direccion character varying(200),
    comuna character varying(60),
    forma_pago character varying(20) DEFAULT 'contado'::character varying NOT NULL,
    pago_pendiente boolean DEFAULT false NOT NULL,
    actualizado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_estado CHECK (((estado)::text = ANY ((ARRAY['recibido'::character varying, 'en_preparacion'::character varying, 'despachado'::character varying, 'listo_retiro'::character varying, 'entregado'::character varying, 'cancelado'::character varying])::text[]))),
    CONSTRAINT chk_forma_pago CHECK (((forma_pago)::text = ANY ((ARRAY['contado'::character varying, 'cuenta_corriente'::character varying])::text[]))),
    CONSTRAINT compras_check CHECK ((total = ((subtotal + iva) + envio))),
    CONSTRAINT compras_envio_check CHECK ((envio >= (0)::numeric)),
    CONSTRAINT compras_iva_check CHECK ((iva >= (0)::numeric)),
    CONSTRAINT compras_subtotal_check CHECK ((subtotal >= (0)::numeric)),
    CONSTRAINT compras_total_check CHECK ((total >= (0)::numeric))
);


--
-- Name: compras_id_compra_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.compras ALTER COLUMN id_compra ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.compras_id_compra_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: detalle_compra; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.detalle_compra (
    id_compra integer NOT NULL,
    codigo character varying(30) NOT NULL,
    cantidad integer NOT NULL,
    precio_unitario numeric(12,2) NOT NULL,
    CONSTRAINT detalle_compra_cantidad_check CHECK ((cantidad > 0)),
    CONSTRAINT detalle_compra_precio_unitario_check CHECK ((precio_unitario > (0)::numeric))
);


--
-- Name: mensajes_contacto; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mensajes_contacto (
    id integer NOT NULL,
    nombre character varying(100) NOT NULL,
    email character varying(150) NOT NULL,
    mensaje text NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: mensajes_contacto_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.mensajes_contacto ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.mensajes_contacto_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: producto_visto; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.producto_visto (
    id_usuario integer NOT NULL,
    codigo character varying(30) NOT NULL,
    visto_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: productos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.productos (
    codigo character varying(10) NOT NULL,
    categoria character varying(50) NOT NULL,
    subcategoria character varying(50),
    nombre character varying(120) NOT NULL,
    marca character varying(50),
    unidad character varying(20),
    precio_compra integer NOT NULL,
    precio_venta integer NOT NULL,
    stock integer DEFAULT 0 NOT NULL,
    stock_minimo integer DEFAULT 0 NOT NULL,
    origen character varying(10),
    creado_en timestamp without time zone DEFAULT now(),
    destacado boolean DEFAULT false NOT NULL,
    CONSTRAINT productos_precio_compra_check CHECK ((precio_compra >= 0)),
    CONSTRAINT productos_precio_venta_check CHECK ((precio_venta >= 0)),
    CONSTRAINT productos_stock_check CHECK ((stock >= 0))
);


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    id integer NOT NULL,
    nombre character varying(50) NOT NULL,
    descripcion text
);


--
-- Name: roles_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.roles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: roles_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.roles_id_seq OWNED BY public.roles.id;


--
-- Name: usuarios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuarios (
    id integer NOT NULL,
    nombre character varying(100) NOT NULL,
    email character varying(120) NOT NULL,
    password_hash text NOT NULL,
    rol_id integer NOT NULL,
    activo boolean DEFAULT true,
    creado_en timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    telefono character varying(20),
    cuenta_corriente boolean DEFAULT false NOT NULL,
    limite_credito numeric(12,2) DEFAULT 0 NOT NULL,
    CONSTRAINT usuarios_limite_credito_check CHECK ((limite_credito >= (0)::numeric))
);


--
-- Name: usuarios_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.usuarios_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: usuarios_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.usuarios_id_seq OWNED BY public.usuarios.id;


--
-- Name: roles id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles ALTER COLUMN id SET DEFAULT nextval('public.roles_id_seq'::regclass);


--
-- Name: usuarios id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios ALTER COLUMN id SET DEFAULT nextval('public.usuarios_id_seq'::regclass);


--
-- Data for Name: carrito_item; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.carrito_item (id_usuario, codigo, cantidad, metodo_envio) FROM stdin;
\.


--
-- Data for Name: categorias; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.categorias (id, nombre) FROM stdin;
1	Pinturas
2	Herramientas
3	Seguridad
4	Madera
5	Electricidad
6	Gasfitería
7	Mat. Construcción
8	Jardín
9	Herramientas eléctricas
10	Tornillería
11	Herramientas manuales
\.


--
-- Data for Name: compras; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.compras (id_compra, id_usuario, fecha, subtotal, iva, envio, total, metodo_envio, estado, direccion, comuna, forma_pago, pago_pendiente, actualizado_en) FROM stdin;
1	1	2026-12-11 04:11:05.978126+00	7380.00	1402.20	3990.00	12772.20	despacho	recibido	\N	\N	contado	f	2026-12-11 06:01:17.498964+00
\.


--
-- Data for Name: detalle_compra; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.detalle_compra (id_compra, codigo, cantidad, precio_unitario) FROM stdin;
1	EL004	2	3690.00
\.


--
-- Data for Name: mensajes_contacto; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.mensajes_contacto (id, nombre, email, mensaje, creado_en) FROM stdin;
\.


--
-- Data for Name: producto_visto; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.producto_visto (id_usuario, codigo, visto_en) FROM stdin;
1	EL003	2026-12-11 04:11:37.737419+00
1	EL004	2026-12-11 04:11:41.05688+00
1	EL002	2026-12-11 06:36:24.562947+00
\.


--
-- Data for Name: productos; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.productos (codigo, categoria, subcategoria, nombre, marca, unidad, precio_compra, precio_venta, stock, stock_minimo, origen, creado_en, destacado) FROM stdin;
HM-001	Herramientas manuales	Martillos	Martillo carpintero 16 oz	Stanley	unidad	5500	8990	25	5	\N	2026-11-26 05:05:36.535439	f
HE-001	Herramientas eléctricas	Taladros	Taladro percutor 650W	Bosch	unidad	32000	49990	10	3	\N	2026-11-26 05:05:36.535439	f
PI-001	Pinturas	Látex	Pintura látex blanca 1 gal	Sherwin	galón	9800	15990	40	10	\N	2026-11-26 05:05:36.535439	f
MC001	Mat. Construcción	Cementos	Cemento Polpaico gris 25 kg	Polpaico	Saco	3200	5990	80	20	seed	2026-11-11 05:18:29.912728	f
MC002	Mat. Construcción	Cementos	Cemento Melón blanco 25 kg	Melón	Saco	4100	7490	40	10	seed	2026-11-11 05:18:29.912728	f
MC003	Mat. Construcción	Morteros	Mortero cola cerámica 25 kg	Volcán	Saco	2800	5200	50	15	seed	2026-11-11 05:18:29.912728	f
MC004	Mat. Construcción	Morteros	Mortero nivelador piso 25 kg	Weber	Saco	3500	6490	30	10	\N	2026-11-30 00:43:28.320268	f
MC005	Mat. Construcción	Áridos	Arena fina construcción 25 kg	Granel	Saco	800	1800	60	20	\N	2026-11-30 00:43:28.320268	f
MC006	Mat. Construcción	Áridos	Ripio 25 kg	Granel	Saco	700	1500	60	20	\N	2026-11-30 00:43:28.320268	f
MC007	Mat. Construcción	Ladrillos	Ladrillo fiscal N°5	Local	Unidad	190	380	500	100	\N	2026-11-30 00:43:28.320268	f
MC008	Mat. Construcción	Ladrillos	Ladrillo prensado 6x14x29 cm	Melón	Unidad	280	550	300	80	\N	2026-11-30 00:43:28.320268	f
MC009	Mat. Construcción	Bloques	Bloque de hormigón 19x19x39 cm	Volcán	Unidad	620	1200	200	50	\N	2026-11-30 00:43:28.320268	f
MC010	Mat. Construcción	Bloques	Bloque liviano 10x20x40 cm	Ytong	Unidad	890	1690	100	30	\N	2026-11-30 00:43:28.320268	f
PT001	Pinturas	Látex	Pintura látex interior 1 galón blanco	Sipa	Galón	5200	9990	40	10	lambda	2026-11-11 08:00:36.515926	f
PT002	Pinturas	Látex	Pintura látex interior 4 litros (varios col.)	Sipa	Envase 4L	6800	12990	30	8	lambda	2026-11-11 08:08:58.483912	f
PT003	Pinturas	Látex	Pintura látex exterior 1 galón blanco	Kömex	Galón	7200	13990	25	8	\N	2026-11-30 00:43:28.320268	f
PT004	Pinturas	Esmalte	Esmalte sintético 1/4 litro (varios col.)	Sipa	1/4 L	2100	4290	50	15	\N	2026-11-30 00:43:28.320268	f
PT005	Pinturas	Esmalte	Esmalte sintético 1 litro (varios col.)	Sipa	1 litro	4800	9490	30	10	\N	2026-11-30 00:43:28.320268	f
PT006	Pinturas	Antihumedad	Pintura antihumedad 1 galón blanco	Kömex	Galón	9500	17990	15	5	\N	2026-11-30 00:43:28.320268	f
PT007	Pinturas	Accesorios	Rodillo lana 23 cm con mango	Wurth	Unidad	1900	3990	30	10	\N	2026-11-30 00:43:28.320268	f
PT008	Pinturas	Accesorios	Brocha cerda natural 3"	Sipa	Unidad	800	1690	40	10	\N	2026-11-30 00:43:28.320268	f
PT009	Pinturas	Accesorios	Cinta de enmascarar 24mm x 50m	3M	Rollo	1200	2490	60	20	\N	2026-11-30 00:43:28.320268	f
HM001	Herramientas	Manuales	Martillo carpintero 500g	Stanley	Unidad	4200	7990	20	5	ec2	2026-11-11 06:04:36.245366	f
HM002	Herramientas	Manuales	Alicate universal 8"	Stanley	Unidad	3800	7290	15	5	\N	2026-11-30 00:43:28.320268	f
HM003	Herramientas	Manuales	Destornillador plano 6x100mm	Stanley	Unidad	900	1990	30	10	\N	2026-11-30 00:43:28.320268	f
HM004	Herramientas	Manuales	Destornillador Phillips PH2 6x100mm	Stanley	Unidad	900	1990	30	10	\N	2026-11-30 00:43:28.320268	f
HM005	Herramientas	Manuales	Llave ajustable 10"	Bahco	Unidad	4500	8490	12	4	\N	2026-11-30 00:43:28.320268	f
HM006	Herramientas	Manuales	Juego llaves hexagonales métrico x9	Stanley	Set	2800	5490	15	5	\N	2026-11-30 00:43:28.320268	f
HM007	Herramientas	Manuales	Serrucho 20" 7 dientes por pulgada	Stanley	Unidad	4900	9490	10	3	\N	2026-11-30 00:43:28.320268	f
HM008	Herramientas	Manuales	Nivel de burbuja 60 cm	Stanley	Unidad	5500	10490	8	3	\N	2026-11-30 00:43:28.320268	f
HM009	Herramientas	Manuales	Metro de tela 5m	Stanley	Unidad	2200	4290	25	8	\N	2026-11-30 00:43:28.320268	f
HM010	Herramientas	Manuales	Cinta métrica 8m autoblocante	Stanley	Unidad	3200	6490	20	6	\N	2026-11-30 00:43:28.320268	f
HE001	Herramientas	Eléctricas	Taladro percutor 650W 13mm	Makita	Unidad	42000	79990	8	2	\N	2026-11-30 00:43:28.320268	f
HE002	Herramientas	Eléctricas	Atornillador inalámbrico 12V (kit)	Makita	Unidad	55000	104990	5	2	\N	2026-11-30 00:43:28.320268	f
HE003	Herramientas	Eléctricas	Amoladora angular 4.5" 800W	Makita	Unidad	28000	54990	8	2	\N	2026-11-30 00:43:28.320268	f
HE004	Herramientas	Eléctricas	Sierra circular 7-1/4" 1200W	Skil	Unidad	38000	72990	4	1	\N	2026-11-30 00:43:28.320268	f
HE005	Herramientas	Eléctricas	Lijadora orbital 180W	Black+Decker	Unidad	18000	34990	6	2	\N	2026-11-30 00:43:28.320268	f
HE006	Herramientas	Eléctricas	Caladora 500W	Skil	Unidad	22000	42990	4	1	\N	2026-11-30 00:43:28.320268	f
GS001	Gasfitería	Tuberías	Cañería PVC 1/2" x 6m	Tigre	Unidad	2800	5490	30	10	\N	2026-11-30 00:43:28.320268	f
GS002	Gasfitería	Tuberías	Cañería PVC 3/4" x 6m	Tigre	Unidad	3900	7490	25	8	\N	2026-11-30 00:43:28.320268	f
GS003	Gasfitería	Tuberías	Cañería cobre 1/2" x 5m	Codelco	Unidad	9500	17990	15	5	\N	2026-11-30 00:43:28.320268	f
GS004	Gasfitería	Uniones	Codo PVC 1/2" 90°	Tigre	Unidad	180	390	100	30	\N	2026-11-30 00:43:28.320268	f
GS005	Gasfitería	Uniones	Te PVC 1/2"	Tigre	Unidad	220	450	80	25	\N	2026-11-30 00:43:28.320268	f
GS006	Gasfitería	Uniones	Unión doble PVC 1/2"	Tigre	Unidad	150	320	80	25	\N	2026-11-30 00:43:28.320268	f
GS007	Gasfitería	Llaves	Llave de paso esfera 1/2" latón	Emmeti	Unidad	1800	3490	30	10	\N	2026-11-30 00:43:28.320268	f
GS008	Gasfitería	Llaves	Llave de paso esfera 3/4" latón	Emmeti	Unidad	2500	4990	20	8	\N	2026-11-30 00:43:28.320268	f
GS009	Gasfitería	Grifería	Grifería lavamanos monocomando cromo	Corona	Unidad	12000	22990	10	3	\N	2026-11-30 00:43:28.320268	f
GS010	Gasfitería	Grifería	Grifería cocina monocomando cuello alto	Corona	Unidad	15000	28990	8	2	\N	2026-11-30 00:43:28.320268	f
GS011	Gasfitería	Sellos	Teflón 3/4" x 12m	3M	Rollo	350	790	80	25	\N	2026-11-30 00:43:28.320268	f
GS012	Gasfitería	Sellos	Silicona transparente 280ml	Wacker	Cartucho	2800	5490	25	8	\N	2026-11-30 00:43:28.320268	f
EL001	Electricidad	Conductores	Cable unipolar 1.5mm² (por metro)	Condulac	Metro	290	590	100	30	\N	2026-11-30 00:43:28.320268	f
EL002	Electricidad	Conductores	Cable unipolar 2.5mm² (por metro)	Condulac	Metro	390	790	100	30	\N	2026-11-30 00:43:28.320268	f
EL003	Electricidad	Conductores	Cable dúplex paralelo 2x1.5mm² (por metro)	Condulac	Metro	490	990	80	25	\N	2026-11-30 00:43:28.320268	f
EL005	Electricidad	Enchufes	Enchufe doble empotrar 16A c/tierra	Bticino	Unidad	2800	5490	40	12	\N	2026-11-30 00:43:28.320268	f
EL006	Electricidad	Interruptores	Interruptor simple empotrar	Bticino	Unidad	1600	3190	50	15	\N	2026-11-30 00:43:28.320268	f
EL007	Electricidad	Interruptores	Interruptor doble empotrar	Bticino	Unidad	2200	4290	35	10	\N	2026-11-30 00:43:28.320268	f
EL008	Electricidad	Tableros	Tablero eléctrico 4 espacios DIN	Legrand	Unidad	12000	22990	8	2	\N	2026-11-30 00:43:28.320268	f
EL009	Electricidad	Tableros	Disyuntor termomagnético 16A unipolar	Schneider	Unidad	3200	6490	20	5	\N	2026-11-30 00:43:28.320268	f
EL010	Electricidad	Tableros	Disyuntor termomagnético 25A unipolar	Schneider	Unidad	3500	6990	20	5	\N	2026-11-30 00:43:28.320268	f
EL011	Electricidad	Iluminación	Ampolleta LED 9W E27 luz fría	Philips	Unidad	1900	3990	60	20	\N	2026-11-30 00:43:28.320268	f
EL012	Electricidad	Iluminación	Ampolleta LED 12W E27 luz cálida	Philips	Unidad	2200	4490	50	15	\N	2026-11-30 00:43:28.320268	f
EL013	Electricidad	Iluminación	Panel LED empotrar 18W 22cm	Ledvance	Unidad	5800	11490	20	6	\N	2026-11-30 00:43:28.320268	f
TR001	Tornillería	Tornillos	Tornillo autoperf. 8x1" caja 100 unid.	Hilti	Caja	1500	2990	40	12	\N	2026-11-30 00:43:28.320268	f
TR002	Tornillería	Tornillos	Tornillo madera 4x40mm caja 100 unid.	Hilti	Caja	1200	2490	40	12	\N	2026-11-30 00:43:28.320268	f
TR003	Tornillería	Tornillos	Tornillo volcanita 3.5x25mm caja 200 unid.	Hilti	Caja	1800	3490	30	10	\N	2026-11-30 00:43:28.320268	f
TR004	Tornillería	Tacos	Taco fisher S6 bolsa 100 unid.	Fischer	Bolsa	1600	3190	35	10	\N	2026-11-30 00:43:28.320268	f
TR005	Tornillería	Tacos	Taco fisher S8 bolsa 50 unid.	Fischer	Bolsa	1400	2890	30	10	\N	2026-11-30 00:43:28.320268	f
TR006	Tornillería	Pernos	Perno hex. 3/8" x 2" c/tuerca y golilla	Granel	Unidad	120	290	200	50	\N	2026-11-30 00:43:28.320268	f
TR007	Tornillería	Anclajes	Perno de anclaje 10x100mm	Hilti	Unidad	480	990	60	15	\N	2026-11-30 00:43:28.320268	f
TR008	Tornillería	Anclajes	Anclaje químico epoxi 300ml	Fischer	Cartucho	8500	15990	8	2	\N	2026-11-30 00:43:28.320268	f
MD001	Madera	Pino cepillado	Pino cepillado 1x3" x 3m	Local	Unidad	2100	4290	40	12	\N	2026-11-30 00:43:28.320268	f
MD002	Madera	Pino cepillado	Pino cepillado 2x4" x 3m	Local	Unidad	3800	7490	30	10	\N	2026-11-30 00:43:28.320268	f
MD003	Madera	Tableros	Terciado estructural 18mm 1.22x2.44m	Arauco	Plancha	18000	34990	20	5	\N	2026-11-30 00:43:28.320268	f
MD004	Madera	Tableros	MDF 15mm 1.22x2.44m	Arauco	Plancha	14000	27990	15	4	\N	2026-11-30 00:43:28.320268	f
MD005	Madera	Tableros	OSB 9mm 1.22x2.44m	Arauco	Plancha	9500	18990	18	5	\N	2026-11-30 00:43:28.320268	f
MD006	Madera	Tableros	Volcanita estándar 10mm 1.2x2.4m	Volcán	Plancha	4500	8990	30	8	\N	2026-11-30 00:43:28.320268	f
MD007	Madera	Tableros	Volcanita resistente humedad 10mm	Volcán	Plancha	6200	11990	15	4	\N	2026-11-30 00:43:28.320268	f
SE001	Seguridad	EPP	Casco seguridad blanco	3M	Unidad	3500	6990	15	5	\N	2026-11-30 00:43:28.320268	f
SE002	Seguridad	EPP	Guantes de cuero talla L	3M	Par	1800	3690	20	6	\N	2026-11-30 00:43:28.320268	f
SE003	Seguridad	EPP	Antiparras de seguridad clear	3M	Unidad	1200	2490	25	8	\N	2026-11-30 00:43:28.320268	f
SE004	Seguridad	EPP	Mascarilla respirador N95 (caja x10)	3M	Caja	5500	10990	10	3	\N	2026-11-30 00:43:28.320268	f
SE005	Seguridad	EPP	Arnés de seguridad 1 punto	3M	Unidad	18000	34990	4	1	\N	2026-11-30 00:43:28.320268	f
JA001	Jardín	Mangueras	Manguera riego 3/4" x 25m	Tigre	Unidad	12000	22990	6	2	\N	2026-11-30 00:43:28.320268	f
JA002	Jardín	Mangueras	Manguera expandible 30m	Bestway	Unidad	15000	28990	5	2	\N	2026-11-30 00:43:28.320268	f
JA003	Jardín	Mangueras	Pistola de riego 8 modos	Bestway	Unidad	2800	5490	10	3	\N	2026-11-30 00:43:28.320268	f
JA004	Jardín	Herramientas	Pala punta redonda #2 con mango	Corona	Unidad	5500	10990	8	2	\N	2026-11-30 00:43:28.320268	f
JA005	Jardín	Herramientas	Rastrillo 16 dientes con mango	Corona	Unidad	4800	9490	6	2	\N	2026-11-30 00:43:28.320268	f
EL004	Electricidad	Enchufes	Enchufe empotrar 16A c/tierra (schuko)	Bticino	Unidad	1900	3690	48	15	\N	2026-11-30 00:43:28.320268	f
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.roles (id, nombre, descripcion) FROM stdin;
1	Administrador	Control total del sistema, usuarios, inventario y reportes
2	Vendedor	Gestión de ventas en mesón, cotizaciones y atención
3	Contratista	Cliente empresa o maestro con precios preferenciales
4	Cliente registrado	Cliente minorista estándar
\.


--
-- Data for Name: usuarios; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.usuarios (id, nombre, email, password_hash, rol_id, activo, creado_en, telefono, cuenta_corriente, limite_credito) FROM stdin;
2	Cliente Prueba	cliente.prueba@gmail.com	$2b$10$IAwVzRCMXZ.WKAdUBPxJPuCWEsAaayte1AwQk4YgpEIb6uxfWx.m.	4	t	2026-11-22 22:24:12.170485	\N	f	0.00
4	isahac	andreeisahac@gmail.com	$2b$10$HeXzO8yoz8JdEDcsdlCIB.G.aciE40L.zrj6pltVplKs2Ef6jvniS	4	t	2026-11-29 00:37:32.299768	123123123	f	0.00
5	juan	juan@gmail.com	$2b$10$KfAfN4.0ofFlbPsFzlI2k.K0gjLs0OEjgiViTosROUgK5OnGMWpPW	4	t	2026-11-29 00:44:06.882256	45646445454	f	0.00
1	Administrador Maestros	admin@maestros.cl	$2b$10$Lu5urzvS54LYnGACUd3tOeXZ22mxxb91oVEj4zJrPswdlIbzJYJvy	1	t	2026-11-22 21:07:52.258563	\N	f	0.00
7	Santiago	santi@gmail.com	$2b$10$oOkWcs4yZhlMzq3nMqcE3.1xuOuxDOheOxsa8DDSZx9auThWbb/6e	4	t	2026-11-29 02:15:58.197792	9182372918	f	0.00
8	Vendedor Prueba	vendedor.prueba@gmail.com	$2b$10$FZ2zuw2GlHQGBxzVUkrDNOEmdVHt/QS20cx367cSPf7b0RsvtZcu.	2	t	2026-12-11 21:25:15.166542	\N	f	0.00
\.


--
-- Name: categorias_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.categorias_id_seq', 11, true);


--
-- Name: compras_id_compra_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.compras_id_compra_seq', 1, true);


--
-- Name: mensajes_contacto_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.mensajes_contacto_id_seq', 1, false);


--
-- Name: roles_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.roles_id_seq', 4, true);


--
-- Name: usuarios_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.usuarios_id_seq', 8, true);


--
-- Name: carrito_item carrito_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.carrito_item
    ADD CONSTRAINT carrito_item_pkey PRIMARY KEY (id_usuario, codigo);


--
-- Name: categorias categorias_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT categorias_nombre_key UNIQUE (nombre);


--
-- Name: categorias categorias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categorias
    ADD CONSTRAINT categorias_pkey PRIMARY KEY (id);


--
-- Name: usuarios chk_admin_dominio; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.usuarios
    ADD CONSTRAINT chk_admin_dominio CHECK (((rol_id <> 1) OR ((email)::text ~~ '%@maestros.cl'::text))) NOT VALID;


--
-- Name: compras chk_despacho_dir; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.compras
    ADD CONSTRAINT chk_despacho_dir CHECK ((((metodo_envio)::text <> 'despacho'::text) OR ((direccion IS NOT NULL) AND (comuna IS NOT NULL)))) NOT VALID;


--
-- Name: compras compras_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compras
    ADD CONSTRAINT compras_pkey PRIMARY KEY (id_compra);


--
-- Name: detalle_compra detalle_compra_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.detalle_compra
    ADD CONSTRAINT detalle_compra_pkey PRIMARY KEY (id_compra, codigo);


--
-- Name: mensajes_contacto mensajes_contacto_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_contacto
    ADD CONSTRAINT mensajes_contacto_pkey PRIMARY KEY (id);


--
-- Name: producto_visto producto_visto_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_visto
    ADD CONSTRAINT producto_visto_pkey PRIMARY KEY (id_usuario, codigo);


--
-- Name: productos productos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.productos
    ADD CONSTRAINT productos_pkey PRIMARY KEY (codigo);


--
-- Name: roles roles_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_nombre_key UNIQUE (nombre);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: usuarios usuarios_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_email_key UNIQUE (email);


--
-- Name: usuarios usuarios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_pkey PRIMARY KEY (id);


--
-- Name: idx_compras_usuario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_compras_usuario ON public.compras USING btree (id_usuario);


--
-- Name: carrito_item carrito_item_codigo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.carrito_item
    ADD CONSTRAINT carrito_item_codigo_fkey FOREIGN KEY (codigo) REFERENCES public.productos(codigo) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: carrito_item carrito_item_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.carrito_item
    ADD CONSTRAINT carrito_item_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- Name: compras compras_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.compras
    ADD CONSTRAINT compras_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id) ON DELETE RESTRICT;


--
-- Name: detalle_compra detalle_compra_codigo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.detalle_compra
    ADD CONSTRAINT detalle_compra_codigo_fkey FOREIGN KEY (codigo) REFERENCES public.productos(codigo) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: detalle_compra detalle_compra_id_compra_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.detalle_compra
    ADD CONSTRAINT detalle_compra_id_compra_fkey FOREIGN KEY (id_compra) REFERENCES public.compras(id_compra) ON DELETE CASCADE;


--
-- Name: producto_visto producto_visto_codigo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_visto
    ADD CONSTRAINT producto_visto_codigo_fkey FOREIGN KEY (codigo) REFERENCES public.productos(codigo) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: producto_visto producto_visto_id_usuario_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.producto_visto
    ADD CONSTRAINT producto_visto_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES public.usuarios(id) ON DELETE CASCADE;


--
-- Name: usuarios usuarios_rol_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuarios
    ADD CONSTRAINT usuarios_rol_id_fkey FOREIGN KEY (rol_id) REFERENCES public.roles(id);


--
-- PostgreSQL database dump complete
--

\unrestrict 7uuC6ICiFXFrJYwodGMmOJddgotHizRV3qZF1MX08WqvxaxQ7JkE4AAjRxp7rAo

