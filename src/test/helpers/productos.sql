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

ALTER TABLE public.productos ADD PRIMARY KEY (codigo);
