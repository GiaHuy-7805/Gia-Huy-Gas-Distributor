-- Dump từ PostgreSQL 16 trống sau khi áp V1, V2, V3 bằng psql (KHÔNG qua Flyway, nên không có bảng flyway_schema_history).
--
-- PostgreSQL database dump
--

\restrict X08BVnE0GosW9Me4vcSzutiPGBjxUENgugDheNXNR5IpkMNdutxxDt0r0CbBLYM

-- Dumped from database version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: btree_gist; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;


--
-- Name: EXTENSION btree_gist; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION btree_gist IS 'support for indexing common datatypes in GiST';


--
-- Name: pgcrypto; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;


--
-- Name: EXTENSION pgcrypto; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pgcrypto IS 'cryptographic functions';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_user_id uuid,
    action character varying(50) NOT NULL,
    entity_type character varying(50) NOT NULL,
    entity_id character varying(100) NOT NULL,
    before_data jsonb,
    after_data jsonb,
    ip_address character varying(45),
    user_agent character varying(255),
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: borrowed_shell_balances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.borrowed_shell_balances (
    customer_id uuid NOT NULL,
    cylinder_weight_kg numeric(6,2) NOT NULL,
    quantity_outstanding bigint DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_bsb_qty CHECK ((quantity_outstanding >= 0)),
    CONSTRAINT ck_bsb_weight CHECK ((cylinder_weight_kg = ANY (ARRAY[(12)::numeric, (45)::numeric])))
);


--
-- Name: borrowed_shell_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.borrowed_shell_transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid NOT NULL,
    cylinder_weight_kg numeric(6,2) NOT NULL,
    txn_type character varying(20) NOT NULL,
    quantity bigint NOT NULL,
    source_resolution_id uuid,
    actor_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_bst_qty CHECK ((quantity > 0)),
    CONSTRAINT ck_bst_type CHECK (((txn_type)::text = ANY ((ARRAY['LEND'::character varying, 'RETURN'::character varying, 'REVERSAL'::character varying])::text[]))),
    CONSTRAINT ck_bst_weight CHECK ((cylinder_weight_kg = ANY (ARRAY[(12)::numeric, (45)::numeric])))
);


--
-- Name: brands; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.brands (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(100) NOT NULL,
    description character varying(255),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL
);


--
-- Name: credit_limit_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.credit_limit_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    old_amount bigint NOT NULL,
    new_amount bigint NOT NULL,
    changed_by uuid NOT NULL,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    note character varying(255)
);


--
-- Name: customer_product_prices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customer_product_prices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid NOT NULL,
    product_id uuid NOT NULL,
    unit_price bigint NOT NULL,
    effective_from date NOT NULL,
    effective_to date,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    note character varying(255),
    CONSTRAINT ck_cpp_amount CHECK ((unit_price > 0)),
    CONSTRAINT ck_cpp_range CHECK (((effective_to IS NULL) OR (effective_to > effective_from)))
);


--
-- Name: customers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.customers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(20) NOT NULL,
    name character varying(150) NOT NULL,
    phone character varying(20) NOT NULL,
    address character varying(255) NOT NULL,
    group_code character varying(10) NOT NULL,
    allow_debt boolean NOT NULL,
    debt_mode character varying(10) DEFAULT 'TUNG_DON'::character varying NOT NULL,
    concurrent_debt_threshold integer DEFAULT 1 NOT NULL,
    consecutive_full_ontime_payments integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_customers_debt_mode CHECK (((debt_mode)::text = ANY ((ARRAY['TUNG_DON'::character varying, 'THEO_KY'::character varying])::text[]))),
    CONSTRAINT ck_customers_group CHECK (((group_code)::text = ANY ((ARRAY['LE'::character varying, 'QUAN'::character varying, 'VANG_LAI'::character varying])::text[]))),
    CONSTRAINT ck_customers_ontime_count CHECK ((consecutive_full_ontime_payments >= 0)),
    CONSTRAINT ck_customers_threshold CHECK ((concurrent_debt_threshold >= 1)),
    CONSTRAINT ck_customers_vang_lai_no_debt CHECK ((((group_code)::text <> 'VANG_LAI'::text) OR ((allow_debt = false) AND ((debt_mode)::text = 'TUNG_DON'::text))))
);


--
-- Name: debt_cycles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.debt_cycles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    customer_id uuid NOT NULL,
    cycle_start date NOT NULL,
    cycle_due_date date NOT NULL,
    status character varying(10) DEFAULT 'OPEN'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    closed_at timestamp with time zone,
    CONSTRAINT ck_debt_cycles_month_end CHECK ((cycle_due_date = (((date_trunc('month'::text, (cycle_start)::timestamp with time zone) + '1 mon'::interval) - '1 day'::interval))::date)),
    CONSTRAINT ck_debt_cycles_month_start CHECK ((cycle_start = (date_trunc('month'::text, (cycle_start)::timestamp with time zone))::date)),
    CONSTRAINT ck_debt_cycles_status CHECK (((status)::text = ANY ((ARRAY['OPEN'::character varying, 'CLOSED'::character varying])::text[])))
);


--
-- Name: delivery_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.delivery_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    delivery_person_id uuid NOT NULL,
    assigned_by uuid NOT NULL,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL,
    unassigned_at timestamp with time zone
);


--
-- Name: delivery_persons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.delivery_persons (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(20),
    full_name character varying(150) NOT NULL,
    phone character varying(20),
    is_active boolean DEFAULT true NOT NULL,
    note character varying(255),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL
);


--
-- Name: empty_shell_balances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.empty_shell_balances (
    warehouse_id uuid NOT NULL,
    brand_id uuid NOT NULL,
    cylinder_weight_kg numeric(6,2) NOT NULL,
    quantity_on_hand bigint DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_empty_shell_qty CHECK ((quantity_on_hand >= 0)),
    CONSTRAINT ck_empty_shell_weight CHECK ((cylinder_weight_kg = ANY (ARRAY[(12)::numeric, (45)::numeric])))
);


--
-- Name: inventory_balances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_balances (
    warehouse_id uuid NOT NULL,
    product_id uuid NOT NULL,
    full_quantity bigint DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_inventory_balances_qty CHECK ((full_quantity >= 0))
);


--
-- Name: inventory_movements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventory_movements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    warehouse_id uuid NOT NULL,
    movement_type character varying(30) NOT NULL,
    stock_type character varying(20) NOT NULL,
    product_id uuid,
    brand_id uuid,
    cylinder_weight_kg numeric(6,2),
    quantity_delta bigint NOT NULL,
    reference_type character varying(30) NOT NULL,
    reference_id uuid NOT NULL,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    note character varying(255),
    CONSTRAINT ck_inv_mov_identity CHECK (((((stock_type)::text = 'FULL_PRODUCT'::text) AND (product_id IS NOT NULL) AND (brand_id IS NULL) AND (cylinder_weight_kg IS NULL)) OR (((stock_type)::text = 'EMPTY_SHELL'::text) AND (product_id IS NULL) AND (brand_id IS NOT NULL) AND (cylinder_weight_kg IS NOT NULL)))),
    CONSTRAINT ck_inv_mov_stock_type CHECK (((stock_type)::text = ANY ((ARRAY['FULL_PRODUCT'::character varying, 'EMPTY_SHELL'::character varying])::text[])))
);


--
-- Name: invoice_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    revision_id uuid NOT NULL,
    line_no integer NOT NULL,
    line_type character varying(30) NOT NULL,
    source_order_item_id uuid,
    product_code_snapshot character varying(40),
    product_name_snapshot character varying(150),
    brand_snapshot character varying(100),
    size_snapshot numeric(6,2),
    description_snapshot text NOT NULL,
    unit_snapshot character varying(20),
    quantity bigint,
    unit_price bigint,
    line_amount bigint NOT NULL,
    metadata_snapshot jsonb,
    CONSTRAINT ck_invoice_items_type CHECK (((line_type)::text = ANY ((ARRAY['PRODUCT'::character varying, 'SHELL_CHARGE'::character varying, 'SHELL_BUYBACK_CREDIT'::character varying, 'DISCOUNT'::character varying, 'OTHER'::character varying])::text[])))
);


--
-- Name: invoice_number_counters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_number_counters (
    invoice_date date NOT NULL,
    last_number integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_invoice_number_counters_nonnegative CHECK ((last_number >= 0))
);


--
-- Name: invoice_revisions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_revisions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invoice_id uuid NOT NULL,
    revision_no integer NOT NULL,
    revision_status character varying(20) NOT NULL,
    customer_name_snapshot character varying(150) NOT NULL,
    customer_address_snapshot character varying(255),
    store_name_snapshot character varying(150) NOT NULL,
    store_address_snapshot character varying(255) NOT NULL,
    store_phone_snapshot character varying(50),
    store_tax_code_snapshot character varying(30),
    goods_amount bigint NOT NULL,
    shell_charge_amount bigint NOT NULL,
    shell_buyback_credit_amount bigint NOT NULL,
    total_amount bigint NOT NULL,
    note_snapshot text,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    reason character varying(255),
    store_payout_amount bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_invoice_revisions_status CHECK (((revision_status)::text = ANY ((ARRAY['PROVISIONAL'::character varying, 'OFFICIAL'::character varying])::text[]))),
    CONSTRAINT ck_invoice_revisions_store_payout CHECK ((store_payout_amount >= 0))
);


--
-- Name: invoices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    invoice_number character varying(20) NOT NULL,
    status character varying(20) DEFAULT 'PROVISIONAL'::character varying NOT NULL,
    current_revision_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    issued_at timestamp with time zone,
    CONSTRAINT ck_invoices_status CHECK (((status)::text = ANY ((ARRAY['PROVISIONAL'::character varying, 'OFFICIAL'::character varying])::text[])))
);


--
-- Name: notification_reads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_reads (
    notification_id uuid NOT NULL,
    user_id uuid NOT NULL,
    read_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    type character varying(30) NOT NULL,
    reference_type character varying(30),
    reference_id uuid,
    milestone character varying(30),
    message text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_notifications_type CHECK (((type)::text = ANY ((ARRAY['DEBT_DUE'::character varying, 'LOW_STOCK'::character varying])::text[])))
);


--
-- Name: order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    product_id uuid NOT NULL,
    product_code_snapshot character varying(40) NOT NULL,
    product_name_snapshot character varying(150) NOT NULL,
    brand_name_snapshot character varying(100) NOT NULL,
    cylinder_weight_kg_snapshot numeric(6,2),
    unit_snapshot character varying(20) NOT NULL,
    quantity bigint NOT NULL,
    original_requested_quantity bigint NOT NULL,
    quantity_adjusted_by uuid,
    quantity_adjusted_at timestamp with time zone,
    quantity_adjustment_reason character varying(255),
    unit_price_snapshot bigint NOT NULL,
    goods_amount bigint DEFAULT 0 NOT NULL,
    has_shell_snapshot boolean DEFAULT false NOT NULL,
    shell_quantity bigint DEFAULT 0 NOT NULL,
    shell_unit_price_snapshot bigint,
    shell_charge_amount bigint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_order_items_adjustment_metadata CHECK ((((original_requested_quantity = quantity) AND (quantity_adjusted_by IS NULL) AND (quantity_adjusted_at IS NULL) AND (quantity_adjustment_reason IS NULL)) OR ((original_requested_quantity > quantity) AND (quantity_adjusted_by IS NOT NULL) AND (quantity_adjusted_at IS NOT NULL) AND (quantity_adjustment_reason IS NOT NULL)))),
    CONSTRAINT ck_order_items_amounts CHECK (((unit_price_snapshot >= 0) AND (goods_amount >= 0) AND (shell_quantity >= 0) AND (shell_charge_amount >= 0))),
    CONSTRAINT ck_order_items_original_qty CHECK ((original_requested_quantity >= quantity)),
    CONSTRAINT ck_order_items_qty CHECK ((quantity > 0))
);


--
-- Name: order_payment_confirmations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_payment_confirmations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    cash_received_amount bigint NOT NULL,
    confirmed_by uuid NOT NULL,
    confirmed_at timestamp with time zone DEFAULT now() NOT NULL,
    corrects_confirmation_id uuid,
    reason character varying(255),
    note character varying(255),
    CONSTRAINT ck_opc_amount CHECK ((cash_received_amount >= 0)),
    CONSTRAINT ck_opc_reason_required CHECK (((corrects_confirmation_id IS NULL) OR (reason IS NOT NULL)))
);


--
-- Name: order_shell_resolutions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_shell_resolutions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_item_id uuid NOT NULL,
    resolution_type character varying(20) NOT NULL,
    quantity bigint NOT NULL,
    returned_brand_id uuid,
    returned_brand_name_snapshot character varying(100),
    buyback_condition character varying(20),
    buyback_unit_price_snapshot bigint,
    adjustment_amount bigint DEFAULT 0 NOT NULL,
    confirmed_by uuid NOT NULL,
    confirmed_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_osr_buyback_condition CHECK (((buyback_condition IS NULL) OR ((buyback_condition)::text = ANY ((ARRAY['SAME_BRAND_NEW'::character varying, 'SAME_BRAND_USED'::character varying, 'OTHER_BRAND'::character varying])::text[])))),
    CONSTRAINT ck_osr_qty CHECK ((quantity > 0)),
    CONSTRAINT ck_osr_type CHECK (((resolution_type)::text = ANY ((ARRAY['COLLECTED'::character varying, 'BORROWED'::character varying, 'BUYBACK'::character varying])::text[])))
);


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(30) NOT NULL,
    customer_id uuid NOT NULL,
    created_by uuid NOT NULL,
    order_status character varying(20) DEFAULT 'DRAFT'::character varying NOT NULL,
    payment_status character varying(20) DEFAULT 'UNPAID'::character varying NOT NULL,
    fulfillment_type character varying(10) NOT NULL,
    delivery_address_snapshot character varying(255),
    note character varying(255),
    goods_amount bigint DEFAULT 0 NOT NULL,
    shell_charge_amount bigint DEFAULT 0 NOT NULL,
    shell_buyback_credit_amount bigint DEFAULT 0 NOT NULL,
    total_amount bigint DEFAULT 0 NOT NULL,
    parent_order_id uuid,
    cancelled_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    cancelled_at timestamp with time zone,
    version bigint DEFAULT 0 NOT NULL,
    store_payout_amount bigint DEFAULT 0 NOT NULL,
    store_payout_confirmed_by uuid,
    store_payout_confirmed_at timestamp with time zone,
    CONSTRAINT ck_orders_amounts CHECK (((goods_amount >= 0) AND (shell_charge_amount >= 0) AND (shell_buyback_credit_amount >= 0) AND (total_amount >= 0))),
    CONSTRAINT ck_orders_cancellation_metadata CHECK (((((order_status)::text = 'CANCELLED'::text) AND (cancelled_at IS NOT NULL) AND (cancelled_by IS NOT NULL)) OR (((order_status)::text <> 'CANCELLED'::text) AND (cancelled_at IS NULL) AND (cancelled_by IS NULL)))),
    CONSTRAINT ck_orders_completed_payout_confirmed CHECK ((((order_status)::text <> 'COMPLETED'::text) OR (store_payout_amount = 0) OR (store_payout_confirmed_by IS NOT NULL))),
    CONSTRAINT ck_orders_completed_timestamp CHECK (((((order_status)::text = 'COMPLETED'::text) AND (completed_at IS NOT NULL)) OR (((order_status)::text <> 'COMPLETED'::text) AND (completed_at IS NULL)))),
    CONSTRAINT ck_orders_fulfillment CHECK (((fulfillment_type)::text = ANY ((ARRAY['PICKUP'::character varying, 'DELIVERY'::character varying])::text[]))),
    CONSTRAINT ck_orders_payment_status CHECK (((payment_status)::text = ANY ((ARRAY['UNPAID'::character varying, 'PARTIALLY_PAID'::character varying, 'PAID'::character varying])::text[]))),
    CONSTRAINT ck_orders_payout_confirmation_amount CHECK (((store_payout_confirmed_by IS NULL) OR (store_payout_amount > 0))),
    CONSTRAINT ck_orders_payout_confirmation_pair CHECK (((store_payout_confirmed_by IS NULL) = (store_payout_confirmed_at IS NULL))),
    CONSTRAINT ck_orders_status CHECK (((order_status)::text = ANY ((ARRAY['DRAFT'::character varying, 'COMPLETED'::character varying, 'CANCELLED'::character varying])::text[]))),
    CONSTRAINT ck_orders_store_payout_formula CHECK ((store_payout_amount = GREATEST(((shell_buyback_credit_amount - goods_amount) - shell_charge_amount), (0)::bigint))),
    CONSTRAINT ck_orders_total_formula CHECK ((total_amount = GREATEST(((goods_amount + shell_charge_amount) - shell_buyback_credit_amount), (0)::bigint)))
);


--
-- Name: payment_allocations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_allocations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payment_id uuid NOT NULL,
    receivable_id uuid NOT NULL,
    amount_allocated bigint NOT NULL,
    CONSTRAINT ck_pa_amount CHECK ((amount_allocated > 0))
);


--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid,
    customer_id uuid NOT NULL,
    amount bigint NOT NULL,
    method character varying(10) DEFAULT 'CASH'::character varying NOT NULL,
    received_by uuid NOT NULL,
    received_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_payments_amount CHECK ((amount > 0)),
    CONSTRAINT ck_payments_method CHECK (((method)::text = 'CASH'::text))
);


--
-- Name: permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(50) NOT NULL,
    name character varying(150) NOT NULL,
    module character varying(50) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: product_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(100) NOT NULL,
    warehouse_id uuid NOT NULL,
    min_stock_default bigint DEFAULT 10 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_product_categories_min_stock CHECK ((min_stock_default >= 0))
);


--
-- Name: product_prices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_prices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid NOT NULL,
    unit_price bigint NOT NULL,
    effective_from date NOT NULL,
    effective_to date,
    created_by uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    note character varying(255),
    CONSTRAINT ck_product_prices_amount CHECK ((unit_price > 0)),
    CONSTRAINT ck_product_prices_range CHECK (((effective_to IS NULL) OR (effective_to > effective_from)))
);


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(40) NOT NULL,
    name character varying(150) NOT NULL,
    category_id uuid NOT NULL,
    brand_id uuid NOT NULL,
    unit character varying(20) NOT NULL,
    has_shell boolean DEFAULT false NOT NULL,
    cylinder_weight_kg numeric(6,2),
    description character varying(255),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_products_cylinder_weight CHECK (((cylinder_weight_kg IS NULL) OR (cylinder_weight_kg = ANY (ARRAY[(12)::numeric, (45)::numeric])))),
    CONSTRAINT ck_products_has_shell_weight CHECK (((has_shell = false) OR (cylinder_weight_kg IS NOT NULL)))
);


--
-- Name: receivables; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.receivables (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    customer_id uuid NOT NULL,
    debt_cycle_id uuid,
    amount_due bigint NOT NULL,
    amount_paid bigint DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'OPEN'::character varying NOT NULL,
    due_date date NOT NULL,
    credit_limit_snapshot bigint NOT NULL,
    outstanding_before_snapshot bigint NOT NULL,
    outstanding_after_snapshot bigint NOT NULL,
    over_limit_flag boolean DEFAULT false NOT NULL,
    concurrent_debt_count_snapshot integer DEFAULT 0 NOT NULL,
    over_concurrent_threshold_flag boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_receivables_amount CHECK (((amount_due > 0) AND (amount_paid >= 0) AND (amount_paid <= amount_due))),
    CONSTRAINT ck_receivables_status CHECK (((status)::text = ANY ((ARRAY['OPEN'::character varying, 'PARTIALLY_PAID'::character varying, 'PAID'::character varying])::text[])))
);


--
-- Name: refresh_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.refresh_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    token_hash character varying(64) NOT NULL,
    device_info character varying(255),
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.role_permissions (
    role_id uuid NOT NULL,
    permission_id uuid NOT NULL
);


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(30) NOT NULL,
    name character varying(100) NOT NULL,
    description character varying(255),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL
);


--
-- Name: shell_price_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shell_price_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    price_type character varying(30) NOT NULL,
    cylinder_weight_kg numeric(6,2) NOT NULL,
    old_amount bigint,
    new_amount bigint NOT NULL,
    changed_by uuid NOT NULL,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    note character varying(255)
);


--
-- Name: shell_price_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shell_price_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    cylinder_weight_kg numeric(6,2) NOT NULL,
    price_type character varying(30) NOT NULL,
    amount bigint,
    updated_by uuid NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_shell_price_amount CHECK (((amount IS NULL) OR (amount > 0))),
    CONSTRAINT ck_shell_price_type CHECK (((price_type)::text = ANY ((ARRAY['SELL_TO_CUSTOMER'::character varying, 'BUYBACK_SAME_BRAND_NEW'::character varying, 'BUYBACK_SAME_BRAND_USED'::character varying, 'BUYBACK_OTHER_BRAND'::character varying])::text[]))),
    CONSTRAINT ck_shell_price_weight CHECK ((cylinder_weight_kg = ANY (ARRAY[(12)::numeric, (45)::numeric])))
);


--
-- Name: store_profile; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.store_profile (
    id integer NOT NULL,
    name character varying(150) NOT NULL,
    address character varying(255) NOT NULL,
    phone character varying(50),
    tax_code character varying(30),
    tax_code_is_placeholder boolean DEFAULT false NOT NULL,
    invoice_footer text,
    paper_size character varying(10) DEFAULT 'A5'::character varying NOT NULL,
    updated_by uuid NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_store_profile_singleton CHECK ((id = 1))
);


--
-- Name: system_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.system_settings (
    key character varying(50) NOT NULL,
    value jsonb NOT NULL,
    updated_by uuid NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    user_id uuid NOT NULL,
    role_id uuid NOT NULL
);


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    username character varying(50) NOT NULL,
    password_hash character varying(100) NOT NULL,
    full_name character varying(150) NOT NULL,
    phone character varying(20),
    email character varying(150),
    status character varying(20) DEFAULT 'ACTIVE'::character varying NOT NULL,
    must_change_password boolean DEFAULT false NOT NULL,
    last_login_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ck_users_status CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'LOCKED'::character varying])::text[])))
);


--
-- Name: warehouses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.warehouses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(20) NOT NULL,
    name character varying(100) NOT NULL,
    address character varying(255),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    version bigint DEFAULT 0 NOT NULL
);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: borrowed_shell_balances borrowed_shell_balances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.borrowed_shell_balances
    ADD CONSTRAINT borrowed_shell_balances_pkey PRIMARY KEY (customer_id, cylinder_weight_kg);


--
-- Name: borrowed_shell_transactions borrowed_shell_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.borrowed_shell_transactions
    ADD CONSTRAINT borrowed_shell_transactions_pkey PRIMARY KEY (id);


--
-- Name: brands brands_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brands
    ADD CONSTRAINT brands_pkey PRIMARY KEY (id);


--
-- Name: credit_limit_history credit_limit_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_limit_history
    ADD CONSTRAINT credit_limit_history_pkey PRIMARY KEY (id);


--
-- Name: customer_product_prices customer_product_prices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_product_prices
    ADD CONSTRAINT customer_product_prices_pkey PRIMARY KEY (id);


--
-- Name: customers customers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);


--
-- Name: debt_cycles debt_cycles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.debt_cycles
    ADD CONSTRAINT debt_cycles_pkey PRIMARY KEY (id);


--
-- Name: delivery_assignments delivery_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delivery_assignments
    ADD CONSTRAINT delivery_assignments_pkey PRIMARY KEY (id);


--
-- Name: delivery_persons delivery_persons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delivery_persons
    ADD CONSTRAINT delivery_persons_pkey PRIMARY KEY (id);


--
-- Name: empty_shell_balances empty_shell_balances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.empty_shell_balances
    ADD CONSTRAINT empty_shell_balances_pkey PRIMARY KEY (warehouse_id, brand_id, cylinder_weight_kg);


--
-- Name: customer_product_prices excl_cpp_overlap; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_product_prices
    ADD CONSTRAINT excl_cpp_overlap EXCLUDE USING gist (customer_id WITH =, product_id WITH =, daterange(effective_from, effective_to) WITH &&);


--
-- Name: product_prices excl_product_prices_overlap; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_prices
    ADD CONSTRAINT excl_product_prices_overlap EXCLUDE USING gist (product_id WITH =, daterange(effective_from, effective_to) WITH &&);


--
-- Name: inventory_balances inventory_balances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_balances
    ADD CONSTRAINT inventory_balances_pkey PRIMARY KEY (warehouse_id, product_id);


--
-- Name: inventory_movements inventory_movements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_pkey PRIMARY KEY (id);


--
-- Name: invoice_items invoice_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_pkey PRIMARY KEY (id);


--
-- Name: invoice_number_counters invoice_number_counters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_number_counters
    ADD CONSTRAINT invoice_number_counters_pkey PRIMARY KEY (invoice_date);


--
-- Name: invoice_revisions invoice_revisions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_revisions
    ADD CONSTRAINT invoice_revisions_pkey PRIMARY KEY (id);


--
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);


--
-- Name: notification_reads notification_reads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_reads
    ADD CONSTRAINT notification_reads_pkey PRIMARY KEY (notification_id, user_id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: order_items order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);


--
-- Name: order_payment_confirmations order_payment_confirmations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_payment_confirmations
    ADD CONSTRAINT order_payment_confirmations_pkey PRIMARY KEY (id);


--
-- Name: order_shell_resolutions order_shell_resolutions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_shell_resolutions
    ADD CONSTRAINT order_shell_resolutions_pkey PRIMARY KEY (id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: payment_allocations payment_allocations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT payment_allocations_pkey PRIMARY KEY (id);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- Name: product_categories product_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_categories
    ADD CONSTRAINT product_categories_pkey PRIMARY KEY (id);


--
-- Name: product_prices product_prices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_prices
    ADD CONSTRAINT product_prices_pkey PRIMARY KEY (id);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: receivables receivables_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receivables
    ADD CONSTRAINT receivables_pkey PRIMARY KEY (id);


--
-- Name: refresh_tokens refresh_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (role_id, permission_id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: shell_price_history shell_price_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shell_price_history
    ADD CONSTRAINT shell_price_history_pkey PRIMARY KEY (id);


--
-- Name: shell_price_settings shell_price_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shell_price_settings
    ADD CONSTRAINT shell_price_settings_pkey PRIMARY KEY (id);


--
-- Name: store_profile store_profile_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_profile
    ADD CONSTRAINT store_profile_pkey PRIMARY KEY (id);


--
-- Name: system_settings system_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_pkey PRIMARY KEY (key);


--
-- Name: brands uq_brands_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.brands
    ADD CONSTRAINT uq_brands_code UNIQUE (code);


--
-- Name: customers uq_customers_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT uq_customers_code UNIQUE (code);


--
-- Name: debt_cycles uq_debt_cycles_customer_month; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.debt_cycles
    ADD CONSTRAINT uq_debt_cycles_customer_month UNIQUE (customer_id, cycle_start);


--
-- Name: delivery_persons uq_delivery_persons_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delivery_persons
    ADD CONSTRAINT uq_delivery_persons_code UNIQUE (code);


--
-- Name: invoice_items uq_invoice_items_line; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT uq_invoice_items_line UNIQUE (revision_id, line_no);


--
-- Name: invoice_revisions uq_invoice_revisions_no; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_revisions
    ADD CONSTRAINT uq_invoice_revisions_no UNIQUE (invoice_id, revision_no);


--
-- Name: invoices uq_invoices_number; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT uq_invoices_number UNIQUE (invoice_number);


--
-- Name: invoices uq_invoices_order; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT uq_invoices_order UNIQUE (order_id);


--
-- Name: orders uq_orders_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT uq_orders_code UNIQUE (code);


--
-- Name: payment_allocations uq_payment_allocations_payment_receivable; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT uq_payment_allocations_payment_receivable UNIQUE (payment_id, receivable_id);


--
-- Name: permissions uq_permissions_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT uq_permissions_code UNIQUE (code);


--
-- Name: product_categories uq_product_categories_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_categories
    ADD CONSTRAINT uq_product_categories_code UNIQUE (code);


--
-- Name: products uq_products_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT uq_products_code UNIQUE (code);


--
-- Name: receivables uq_receivables_order; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receivables
    ADD CONSTRAINT uq_receivables_order UNIQUE (order_id);


--
-- Name: refresh_tokens uq_refresh_tokens_hash; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT uq_refresh_tokens_hash UNIQUE (token_hash);


--
-- Name: roles uq_roles_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT uq_roles_code UNIQUE (code);


--
-- Name: shell_price_settings uq_shell_price_settings; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shell_price_settings
    ADD CONSTRAINT uq_shell_price_settings UNIQUE (cylinder_weight_kg, price_type);


--
-- Name: users uq_users_username; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT uq_users_username UNIQUE (username);


--
-- Name: warehouses uq_warehouses_code; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.warehouses
    ADD CONSTRAINT uq_warehouses_code UNIQUE (code);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (user_id, role_id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: warehouses warehouses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.warehouses
    ADD CONSTRAINT warehouses_pkey PRIMARY KEY (id);


--
-- Name: idx_audit_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_created ON public.audit_logs USING btree (created_at);


--
-- Name: idx_audit_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_entity ON public.audit_logs USING btree (entity_type, entity_id);


--
-- Name: idx_cpp_customer_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cpp_customer_product ON public.customer_product_prices USING btree (customer_id, product_id, effective_from);


--
-- Name: idx_customers_group; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_customers_group ON public.customers USING btree (group_code);


--
-- Name: idx_customers_phone; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_customers_phone ON public.customers USING btree (phone);


--
-- Name: idx_debt_cycles_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_debt_cycles_customer ON public.debt_cycles USING btree (customer_id, status);


--
-- Name: idx_inv_mov_warehouse_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_inv_mov_warehouse_created ON public.inventory_movements USING btree (warehouse_id, created_at);


--
-- Name: idx_opc_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_opc_order ON public.order_payment_confirmations USING btree (order_id, confirmed_at);


--
-- Name: idx_order_items_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_order_items_order ON public.order_items USING btree (order_id);


--
-- Name: idx_orders_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_customer ON public.orders USING btree (customer_id);


--
-- Name: idx_orders_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_parent ON public.orders USING btree (parent_order_id);


--
-- Name: idx_orders_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_status ON public.orders USING btree (order_status);


--
-- Name: idx_osr_order_item; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_osr_order_item ON public.order_shell_resolutions USING btree (order_item_id);


--
-- Name: idx_pa_payment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pa_payment ON public.payment_allocations USING btree (payment_id);


--
-- Name: idx_pa_receivable; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pa_receivable ON public.payment_allocations USING btree (receivable_id);


--
-- Name: idx_payments_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_customer ON public.payments USING btree (customer_id);


--
-- Name: idx_payments_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_order ON public.payments USING btree (order_id);


--
-- Name: idx_product_prices_product_effective; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_product_prices_product_effective ON public.product_prices USING btree (product_id, effective_from);


--
-- Name: idx_products_brand; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_brand ON public.products USING btree (brand_id);


--
-- Name: idx_products_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_category ON public.products USING btree (category_id);


--
-- Name: idx_receivables_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_receivables_customer ON public.receivables USING btree (customer_id, status);


--
-- Name: idx_receivables_cycle; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_receivables_cycle ON public.receivables USING btree (debt_cycle_id);


--
-- Name: idx_refresh_tokens_expires; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_refresh_tokens_expires ON public.refresh_tokens USING btree (expires_at);


--
-- Name: idx_refresh_tokens_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_refresh_tokens_user ON public.refresh_tokens USING btree (user_id);


--
-- Name: idx_role_permissions_permission; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_role_permissions_permission ON public.role_permissions USING btree (permission_id);


--
-- Name: idx_user_roles_role; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_roles_role ON public.user_roles USING btree (role_id);


--
-- Name: uq_bst_lend_per_resolution; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_bst_lend_per_resolution ON public.borrowed_shell_transactions USING btree (source_resolution_id) WHERE (((txn_type)::text = 'LEND'::text) AND (source_resolution_id IS NOT NULL));


--
-- Name: uq_delivery_assignments_active; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_delivery_assignments_active ON public.delivery_assignments USING btree (order_id) WHERE (unassigned_at IS NULL);


--
-- Name: uq_inv_mov_full; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_inv_mov_full ON public.inventory_movements USING btree (reference_type, reference_id, product_id) WHERE ((stock_type)::text = 'FULL_PRODUCT'::text);


--
-- Name: uq_inv_mov_shell; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_inv_mov_shell ON public.inventory_movements USING btree (reference_type, reference_id, brand_id, cylinder_weight_kg) WHERE ((stock_type)::text = 'EMPTY_SHELL'::text);


--
-- Name: uq_notifications_reference_milestone; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_notifications_reference_milestone ON public.notifications USING btree (type, reference_type, reference_id, milestone) WHERE ((reference_type IS NOT NULL) AND (reference_id IS NOT NULL) AND (milestone IS NOT NULL));


--
-- Name: uq_opc_corrected_once; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_opc_corrected_once ON public.order_payment_confirmations USING btree (corrects_confirmation_id) WHERE (corrects_confirmation_id IS NOT NULL);


--
-- Name: audit_logs audit_logs_actor_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: borrowed_shell_balances borrowed_shell_balances_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.borrowed_shell_balances
    ADD CONSTRAINT borrowed_shell_balances_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;


--
-- Name: borrowed_shell_transactions borrowed_shell_transactions_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.borrowed_shell_transactions
    ADD CONSTRAINT borrowed_shell_transactions_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id);


--
-- Name: borrowed_shell_transactions borrowed_shell_transactions_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.borrowed_shell_transactions
    ADD CONSTRAINT borrowed_shell_transactions_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;


--
-- Name: borrowed_shell_transactions borrowed_shell_transactions_source_resolution_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.borrowed_shell_transactions
    ADD CONSTRAINT borrowed_shell_transactions_source_resolution_id_fkey FOREIGN KEY (source_resolution_id) REFERENCES public.order_shell_resolutions(id);


--
-- Name: credit_limit_history credit_limit_history_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.credit_limit_history
    ADD CONSTRAINT credit_limit_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.users(id);


--
-- Name: customer_product_prices customer_product_prices_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_product_prices
    ADD CONSTRAINT customer_product_prices_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: customer_product_prices customer_product_prices_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_product_prices
    ADD CONSTRAINT customer_product_prices_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;


--
-- Name: customer_product_prices customer_product_prices_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.customer_product_prices
    ADD CONSTRAINT customer_product_prices_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: debt_cycles debt_cycles_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.debt_cycles
    ADD CONSTRAINT debt_cycles_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;


--
-- Name: delivery_assignments delivery_assignments_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delivery_assignments
    ADD CONSTRAINT delivery_assignments_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.users(id);


--
-- Name: delivery_assignments delivery_assignments_delivery_person_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delivery_assignments
    ADD CONSTRAINT delivery_assignments_delivery_person_id_fkey FOREIGN KEY (delivery_person_id) REFERENCES public.delivery_persons(id);


--
-- Name: delivery_assignments delivery_assignments_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.delivery_assignments
    ADD CONSTRAINT delivery_assignments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;


--
-- Name: empty_shell_balances empty_shell_balances_brand_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.empty_shell_balances
    ADD CONSTRAINT empty_shell_balances_brand_id_fkey FOREIGN KEY (brand_id) REFERENCES public.brands(id) ON DELETE RESTRICT;


--
-- Name: empty_shell_balances empty_shell_balances_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.empty_shell_balances
    ADD CONSTRAINT empty_shell_balances_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE RESTRICT;


--
-- Name: invoices fk_invoices_current_revision; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT fk_invoices_current_revision FOREIGN KEY (current_revision_id) REFERENCES public.invoice_revisions(id);


--
-- Name: inventory_balances inventory_balances_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_balances
    ADD CONSTRAINT inventory_balances_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;


--
-- Name: inventory_balances inventory_balances_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_balances
    ADD CONSTRAINT inventory_balances_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE RESTRICT;


--
-- Name: inventory_movements inventory_movements_brand_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_brand_id_fkey FOREIGN KEY (brand_id) REFERENCES public.brands(id);


--
-- Name: inventory_movements inventory_movements_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: inventory_movements inventory_movements_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);


--
-- Name: inventory_movements inventory_movements_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id);


--
-- Name: invoice_items invoice_items_revision_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_revision_id_fkey FOREIGN KEY (revision_id) REFERENCES public.invoice_revisions(id) ON DELETE CASCADE;


--
-- Name: invoice_items invoice_items_source_order_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_source_order_item_id_fkey FOREIGN KEY (source_order_item_id) REFERENCES public.order_items(id);


--
-- Name: invoice_revisions invoice_revisions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_revisions
    ADD CONSTRAINT invoice_revisions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: invoice_revisions invoice_revisions_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_revisions
    ADD CONSTRAINT invoice_revisions_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE CASCADE;


--
-- Name: invoices invoices_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- Name: notification_reads notification_reads_notification_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_reads
    ADD CONSTRAINT notification_reads_notification_id_fkey FOREIGN KEY (notification_id) REFERENCES public.notifications(id) ON DELETE CASCADE;


--
-- Name: notification_reads notification_reads_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_reads
    ADD CONSTRAINT notification_reads_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: order_items order_items_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;


--
-- Name: order_items order_items_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);


--
-- Name: order_items order_items_quantity_adjusted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_quantity_adjusted_by_fkey FOREIGN KEY (quantity_adjusted_by) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: order_payment_confirmations order_payment_confirmations_confirmed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_payment_confirmations
    ADD CONSTRAINT order_payment_confirmations_confirmed_by_fkey FOREIGN KEY (confirmed_by) REFERENCES public.users(id);


--
-- Name: order_payment_confirmations order_payment_confirmations_corrects_confirmation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_payment_confirmations
    ADD CONSTRAINT order_payment_confirmations_corrects_confirmation_id_fkey FOREIGN KEY (corrects_confirmation_id) REFERENCES public.order_payment_confirmations(id);


--
-- Name: order_payment_confirmations order_payment_confirmations_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_payment_confirmations
    ADD CONSTRAINT order_payment_confirmations_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;


--
-- Name: order_shell_resolutions order_shell_resolutions_confirmed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_shell_resolutions
    ADD CONSTRAINT order_shell_resolutions_confirmed_by_fkey FOREIGN KEY (confirmed_by) REFERENCES public.users(id);


--
-- Name: order_shell_resolutions order_shell_resolutions_order_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_shell_resolutions
    ADD CONSTRAINT order_shell_resolutions_order_item_id_fkey FOREIGN KEY (order_item_id) REFERENCES public.order_items(id) ON DELETE CASCADE;


--
-- Name: order_shell_resolutions order_shell_resolutions_returned_brand_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_shell_resolutions
    ADD CONSTRAINT order_shell_resolutions_returned_brand_id_fkey FOREIGN KEY (returned_brand_id) REFERENCES public.brands(id);


--
-- Name: orders orders_cancelled_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_cancelled_by_fkey FOREIGN KEY (cancelled_by) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: orders orders_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: orders orders_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE RESTRICT;


--
-- Name: orders orders_parent_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_parent_order_id_fkey FOREIGN KEY (parent_order_id) REFERENCES public.orders(id);


--
-- Name: orders orders_store_payout_confirmed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_store_payout_confirmed_by_fkey FOREIGN KEY (store_payout_confirmed_by) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: payment_allocations payment_allocations_payment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT payment_allocations_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id);


--
-- Name: payment_allocations payment_allocations_receivable_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT payment_allocations_receivable_id_fkey FOREIGN KEY (receivable_id) REFERENCES public.receivables(id);


--
-- Name: payments payments_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);


--
-- Name: payments payments_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- Name: payments payments_received_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_received_by_fkey FOREIGN KEY (received_by) REFERENCES public.users(id);


--
-- Name: product_categories product_categories_warehouse_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_categories
    ADD CONSTRAINT product_categories_warehouse_id_fkey FOREIGN KEY (warehouse_id) REFERENCES public.warehouses(id) ON DELETE RESTRICT;


--
-- Name: product_prices product_prices_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_prices
    ADD CONSTRAINT product_prices_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: product_prices product_prices_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_prices
    ADD CONSTRAINT product_prices_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: products products_brand_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_brand_id_fkey FOREIGN KEY (brand_id) REFERENCES public.brands(id) ON DELETE RESTRICT;


--
-- Name: products products_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.product_categories(id) ON DELETE RESTRICT;


--
-- Name: receivables receivables_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receivables
    ADD CONSTRAINT receivables_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customers(id);


--
-- Name: receivables receivables_debt_cycle_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receivables
    ADD CONSTRAINT receivables_debt_cycle_id_fkey FOREIGN KEY (debt_cycle_id) REFERENCES public.debt_cycles(id);


--
-- Name: receivables receivables_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.receivables
    ADD CONSTRAINT receivables_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- Name: refresh_tokens refresh_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.permissions(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE CASCADE;


--
-- Name: shell_price_history shell_price_history_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shell_price_history
    ADD CONSTRAINT shell_price_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.users(id);


--
-- Name: shell_price_settings shell_price_settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shell_price_settings
    ADD CONSTRAINT shell_price_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id);


--
-- Name: store_profile store_profile_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.store_profile
    ADD CONSTRAINT store_profile_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id);


--
-- Name: system_settings system_settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_settings
    ADD CONSTRAINT system_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id);


--
-- Name: user_roles user_roles_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE RESTRICT;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict X08BVnE0GosW9Me4vcSzutiPGBjxUENgugDheNXNR5IpkMNdutxxDt0r0CbBLYM

