-- Omnistock chỉ còn bán lẻ, bán đa kênh (docs/adr/0015). Dịch vụ bán kèm hàng (CAT-9) vẫn giữ.
-- Chỉ chạy trên database mới của Omnistock: phần bỏ đi là dữ liệu thật ở database của MenuViet.
-- Chủ bảng cũng chịu RLS, nên phải mở ra mới đếm và sửa được mọi quán.
ALTER TABLE dining_table NO FORCE ROW LEVEL SECURITY;
ALTER TABLE service_worker NO FORCE ROW LEVEL SECURITY;
ALTER TABLE appointment NO FORCE ROW LEVEL SECURITY;
ALTER TABLE buffet_plan NO FORCE ROW LEVEL SECURITY;
ALTER TABLE sales_order NO FORCE ROW LEVEL SECURITY;
ALTER TABLE menu_item NO FORCE ROW LEVEL SECURITY;
ALTER TABLE menu_item_part NO FORCE ROW LEVEL SECURITY;
ALTER TABLE tenant NO FORCE ROW LEVEL SECURITY;
ALTER TABLE membership NO FORCE ROW LEVEL SECURITY;
ALTER TABLE invitation NO FORCE ROW LEVEL SECURITY;
ALTER TABLE shop_role NO FORCE ROW LEVEL SECURITY;
ALTER TABLE shop_template NO FORCE ROW LEVEL SECURITY;
ALTER TABLE setting_value NO FORCE ROW LEVEL SECURITY;
ALTER TABLE print_template NO FORCE ROW LEVEL SECURITY;
ALTER TABLE config_version NO FORCE ROW LEVEL SECURITY;
ALTER TABLE tenant_milestone NO FORCE ROW LEVEL SECURITY;
ALTER TABLE channel_price NO FORCE ROW LEVEL SECURITY;
ALTER TABLE store_channel_price NO FORCE ROW LEVEL SECURITY;
ALTER TABLE menu_option NO FORCE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT FROM dining_table)
    OR EXISTS (SELECT FROM service_worker)
    OR EXISTS (SELECT FROM appointment)
    OR EXISTS (SELECT FROM buffet_plan)
    OR EXISTS (SELECT FROM sales_order
                WHERE kind = 'DINE_IN' OR status = 'MERGED'
                   OR channel IN ('GRABFOOD', 'SHOPEEFOOD'))
    OR EXISTS (SELECT FROM menu_item i WHERE NOT i.goods AND NOT EXISTS (
                 SELECT FROM menu_item_part p WHERE p.tenant_id = i.tenant_id AND p.item_id = i.id))
  THEN
    RAISE EXCEPTION 'Database này có dữ liệu quán ăn hoặc lịch hẹn của MenuViet'
      USING HINT = 'Omnistock phải dùng database riêng, tạo mới. Xem docs/adr/0015.';
  END IF;
END $$;

-- Vai trò, quyền, mức cài đặt.
ALTER TABLE membership DROP CONSTRAINT membership_role_check;
ALTER TABLE invitation DROP CONSTRAINT invitation_role_check;
ALTER TABLE shop_role DROP CONSTRAINT shop_role_roles_check, DROP CONSTRAINT shop_role_denied_check;
UPDATE membership SET role = CASE role WHEN 'WAITER' THEN 'SELLER' ELSE 'WAREHOUSE' END
  WHERE role IN ('WAITER', 'KITCHEN');
UPDATE invitation SET role = CASE role WHEN 'WAITER' THEN 'SELLER' ELSE 'WAREHOUSE' END
  WHERE role IN ('WAITER', 'KITCHEN');
UPDATE shop_role SET
  roles = ARRAY(SELECT DISTINCT CASE r WHEN 'WAITER' THEN 'SELLER' WHEN 'KITCHEN' THEN 'WAREHOUSE'
                                  ELSE r END FROM unnest(roles) r),
  denied = ARRAY(SELECT d FROM unnest(denied) d WHERE d <> ALL (
    '{TABLE,SERVED,COOK,GUEST_ROUND,SEAT,BOOKING,CLOCK,BUFFET_EXTEND,TABLE_SETUP,APPOINTMENT,WORKER_PAY}'
    ::text[]));
ALTER TABLE membership ADD CONSTRAINT membership_role_check CHECK (
  role IN ('OWNER', 'MANAGER', 'CASHIER', 'SELLER', 'WAREHOUSE', 'DRIVER'));
ALTER TABLE invitation ADD CONSTRAINT invitation_role_check CHECK (
  role IN ('OWNER', 'MANAGER', 'CASHIER', 'SELLER', 'WAREHOUSE', 'DRIVER'));
ALTER TABLE shop_role
  ADD CONSTRAINT shop_role_roles_check CHECK (
    cardinality(roles) BETWEEN 1 AND 5
    AND roles <@ '{MANAGER,CASHIER,SELLER,WAREHOUSE,DRIVER}'
    AND (cardinality(roles) = 1 OR NOT 'MANAGER' = ANY (roles))),
  ADD CONSTRAINT shop_role_denied_check CHECK (denied <@ (
    '{ORDER,COUNTER,BILL,WEB_ORDER,DELIVERED,QUOTE,CANCEL_ASK,CANCEL_DECIDE,SHIFT,DAY,' ||
    'DISCOUNT,DISCOUNT_DECIDE,SURCHARGE,RETURN,CASH_MOVE,MONEY_DECIDE,CREDIT,DEBT,' ||
    'DEPOSIT,DEPOSIT_KEEP,DRAWER,PAYOUT,CHANNEL_IMPORT,INVOICE_ASK,INVOICE,SOLD_OUT,' ||
    'MENU,STORE_PRICE,STOCK_IN,STOCK_OUT,STOCK_VIEW,STOCK_DECIDE,PURCHASE,RECIPE,' ||
    'LOOKUP,CUSTOMERS,REPORTS,ALERTS,STAFF,WEB_SHOP,PRINT_SETUP}')::text[]);

DELETE FROM setting_value WHERE name IN (
  'SHOW_TABLES', 'SHOW_KITCHEN', 'SHOW_BOOKINGS', 'SHOW_APPOINTMENTS', 'SHOW_BUFFET',
  'SERVE_FIRST', 'COOK_START', 'KITCHEN_UNDO', 'CLOCK_FREE', 'BUFFET_SOON', 'BOOKING_SHOWN',
  'BOOKING_AHEAD', 'QR_ORDER', 'QR_DIRECT', 'QR_ITEM_QUANTITY', 'QR_ROUND_TOTAL', 'QR_ROUNDS',
  'QR_TABLE_WAITING', 'QR_ROUND_WAITS', 'QR_BILL_KEPT', 'GUEST_BOOKING_NOTICE',
  'GUEST_BOOKING_AHEAD', 'GUEST_BOOKING_LENGTH', 'GUEST_BOOKING_OPEN', 'GUEST_BOOKING_WAITING',
  'KITCHEN_CANCELS', 'ALERT_DEPOSIT_ELSEWHERE', 'ALERT_DEPOSIT_ELSEWHERE_AMOUNT',
  'ALERT_CLOCK_STOPPED', 'ALERT_CLOCK_STOPPED_AFTER', 'ALERT_CLOCK_STOPPED_DAYS',
  'ALERT_CLOCK_STOPPED_COUNT', 'ALERT_CLOCK_STOPPED_PERCENT', 'ALERT_TICKETS_SHORT',
  'ALERT_TICKETS_SHORT_AMOUNT');
DELETE FROM print_template WHERE kind = 'KITCHEN';
DELETE FROM config_version WHERE part IN ('SERVICE_CHARGE', 'PRINT_KITCHEN');
DELETE FROM tenant_milestone WHERE step = 'TABLES_ADDED';
ALTER TABLE tenant_milestone DROP CONSTRAINT tenant_milestone_step_check;
ALTER TABLE tenant_milestone ADD CONSTRAINT tenant_milestone_step_check CHECK (
  step IN ('OWNER_JOINED', 'MENU_ADDED', 'STAFF_JOINED', 'SHIFT_OPENED', 'SOLD'));

-- Ngành: chỉ còn các ngành bán lẻ.
ALTER TABLE tenant DROP CONSTRAINT tenant_business_line_fits_trade, DROP COLUMN trade;
UPDATE tenant SET business_line = 'OTHER'
  WHERE business_line IN ('SERVICES', 'EATERY', 'CAFE', 'KARAOKE', 'MIXED');
UPDATE shop_template SET business_line = 'OTHER'
  WHERE business_line IN ('SERVICES', 'EATERY', 'CAFE', 'KARAOKE', 'MIXED');
ALTER TABLE tenant ADD CONSTRAINT tenant_business_line_check CHECK (
  business_line IN ('GROCERY', 'FASHION', 'COSMETICS', 'ELECTRONICS', 'MATERIALS', 'OTHER'));

-- Kênh bán.
DELETE FROM channel_price WHERE channel IN ('QR', 'GRABFOOD', 'SHOPEEFOOD');
DELETE FROM store_channel_price WHERE channel IN ('QR', 'GRABFOOD', 'SHOPEEFOOD');
UPDATE menu_option SET not_sold_on =
    ARRAY(SELECT c FROM unnest(not_sold_on) c WHERE c NOT IN ('QR', 'GRABFOOD', 'SHOPEEFOOD'))
  WHERE not_sold_on && '{QR,GRABFOOD,SHOPEEFOOD}';
ALTER TABLE channel_price
  DROP CONSTRAINT channel_price_channel_check, DROP CONSTRAINT channel_price_not_at_the_shop,
  ADD CONSTRAINT channel_price_channel_check CHECK (channel IN (
    'DIRECT', 'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA')),
  ADD CONSTRAINT channel_price_not_at_the_shop CHECK (channel <> 'DIRECT' OR price IS NULL);
ALTER TABLE store_channel_price
  DROP CONSTRAINT store_channel_price_channel_check,
  DROP CONSTRAINT store_channel_price_not_at_the_shop,
  ADD CONSTRAINT store_channel_price_channel_check CHECK (channel IN (
    'DIRECT', 'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA')),
  ADD CONSTRAINT store_channel_price_not_at_the_shop CHECK (channel <> 'DIRECT' OR price IS NULL);
ALTER TABLE menu_option
  DROP CONSTRAINT menu_option_not_sold_on_check,
  ADD CONSTRAINT menu_option_not_sold_on_check CHECK (
    not_sold_on <@ '{DIRECT,WEB,ZALO,FACEBOOK,SHOPEE,TIKTOK_SHOP,LAZADA}');
ALTER TABLE menu_price_change
  DROP CONSTRAINT menu_price_change_channel_check,
  ADD CONSTRAINT menu_price_change_channel_check CHECK (channel IN (
    'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA'));
ALTER TABLE payment
  DROP CONSTRAINT payment_channel_check,
  ADD CONSTRAINT payment_channel_check CHECK (channel IN ('SHOPEE', 'TIKTOK_SHOP', 'LAZADA'));

-- Đơn hàng: mỗi đơn đứng riêng, không nhóm bill, không phí phục vụ, không tiền giờ.
DROP INDEX sales_order_food_code, sales_order_main;
ALTER TABLE sales_order
  DROP CONSTRAINT sales_order_channel_check, DROP CONSTRAINT sales_order_check4,
  DROP CONSTRAINT sales_order_check5, DROP CONSTRAINT sales_order_check7,
  DROP CONSTRAINT sales_order_check8, DROP CONSTRAINT sales_order_guests_at_main_bill,
  DROP CONSTRAINT sales_order_kind_check, DROP CONSTRAINT sales_order_status_check,
  DROP CONSTRAINT sales_order_surcharge_due,
  DROP COLUMN appointment_id, DROP COLUMN main_id, DROP COLUMN bill_no, DROP COLUMN merged_into,
  DROP COLUMN service_percent, DROP COLUMN service_fee, DROP COLUMN time_charge, DROP COLUMN guests;
ALTER TABLE sales_order
  ADD CONSTRAINT sales_order_channel_check CHECK (channel IN (
    'DIRECT', 'WEB', 'ZALO', 'FACEBOOK', 'SHOPEE', 'TIKTOK_SHOP', 'LAZADA')),
  ADD CONSTRAINT sales_order_market_has_code CHECK (
    (channel IN ('SHOPEE', 'TIKTOK_SHOP', 'LAZADA')) = (channel_code IS NOT NULL)),
  ADD CONSTRAINT sales_order_kind_check CHECK (kind IN ('TAKEAWAY', 'DELIVERY', 'COUNTER')),
  ADD CONSTRAINT sales_order_status_check CHECK (status IN ('OPEN', 'COMPLETED', 'CANCELLED')),
  ADD CONSTRAINT sales_order_surcharge_due CHECK (surcharge_due IN (0, surcharge));

DROP INDEX order_line_kitchen;
ALTER TABLE order_line
  DROP CONSTRAINT order_line_status_check,
  DROP COLUMN worker_id, DROP COLUMN worker_name, DROP COLUMN commission_percent,
  DROP COLUMN buffet_plan_id, DROP COLUMN list_price, DROP COLUMN replaced,
  DROP COLUMN station, DROP COLUMN goods, DROP COLUMN wasted, DROP COLUMN ready_at;
ALTER TABLE order_line
  ADD CONSTRAINT order_line_status_check CHECK (status IN ('READY', 'SERVED', 'VOIDED'));

-- Danh mục, trang bán, tiền cọc, phiếu in, cảnh báo.
ALTER TABLE menu_category DROP COLUMN station, DROP COLUMN ticket_only;
ALTER TABLE price_schedule DROP COLUMN table_time;
ALTER TABLE web_shop DROP COLUMN booking, DROP COLUMN appointments;
ALTER TABLE deposit DROP COLUMN booking_id;
ALTER TABLE print_log
  DROP CONSTRAINT print_log_kind_check, DROP COLUMN part,
  ADD CONSTRAINT print_log_kind_check CHECK (kind IN (
    'BILL', 'RECEIPT', 'DELIVERY', 'RETURN', 'CASH_MOVE', 'SHIFT', 'STOCK', 'QUOTE'));
ALTER TABLE print_template
  DROP CONSTRAINT print_template_kind_check,
  ADD CONSTRAINT print_template_kind_check CHECK (kind IN (
    'BILL', 'RECEIPT', 'DELIVERY', 'RETURN', 'CASH_MOVE', 'SHIFT', 'STOCK', 'QUOTE'));
ALTER TABLE risk_alert
  DROP CONSTRAINT risk_alert_message_by_rule, DROP CONSTRAINT risk_alert_rule_check,
  DROP CONSTRAINT risk_alert_check3, DROP CONSTRAINT risk_alert_check4,
  DROP COLUMN problem, DROP COLUMN asked;
ALTER TABLE risk_alert
  ADD CONSTRAINT risk_alert_message_by_rule CHECK ((rule = 'STAFF_TIP') = (message IS NOT NULL)),
  ADD CONSTRAINT risk_alert_rule_check CHECK (rule IN (
    'CANCEL_AFTER_BILL', 'CANCEL_RATE', 'CASH_DIFFERENCE', 'DISCOUNT_AFTER_BILL', 'STOCK_LOSS',
    'REFUND_WITHOUT_GOODS', 'POINTS_OFTEN', 'STAFF_TIP', 'GROUP_PRICE_OFTEN', 'CHANNEL_PRICE_LOW'));

DROP TABLE worker_payment, worker_rate, appointment_service, appointment, service_worker,
  buffet_extension, order_buffet, buffet_ticket, buffet_plan_category, buffet_plan,
  bill_report, bill_move, service_charge, table_clock, table_call, guest_round, table_booking,
  table_session, dining_table;

ALTER TABLE sales_order FORCE ROW LEVEL SECURITY;
ALTER TABLE menu_item FORCE ROW LEVEL SECURITY;
ALTER TABLE menu_item_part FORCE ROW LEVEL SECURITY;
ALTER TABLE tenant FORCE ROW LEVEL SECURITY;
ALTER TABLE membership FORCE ROW LEVEL SECURITY;
ALTER TABLE invitation FORCE ROW LEVEL SECURITY;
ALTER TABLE shop_role FORCE ROW LEVEL SECURITY;
ALTER TABLE shop_template FORCE ROW LEVEL SECURITY;
ALTER TABLE setting_value FORCE ROW LEVEL SECURITY;
ALTER TABLE print_template FORCE ROW LEVEL SECURITY;
ALTER TABLE config_version FORCE ROW LEVEL SECURITY;
ALTER TABLE tenant_milestone FORCE ROW LEVEL SECURITY;
ALTER TABLE channel_price FORCE ROW LEVEL SECURITY;
ALTER TABLE store_channel_price FORCE ROW LEVEL SECURITY;
ALTER TABLE menu_option FORCE ROW LEVEL SECURITY;
