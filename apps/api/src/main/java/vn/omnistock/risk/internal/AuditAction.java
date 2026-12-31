package vn.omnistock.risk.internal;

import java.util.Arrays;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Danh mục loại việc trong nhật ký (docs/specs/RSK-4). Tên khớp với tên các module ghi xuống; ghi
 * loại mới mà quên thêm vào đây thì {@code AuditCatalogTest} đỏ.
 */
enum AuditAction {
  // MONEY
  SHIFT_OPENED(AuditGroup.MONEY),
  SHIFT_CLOSED(AuditGroup.MONEY),
  CASH_DRAWER_SAVED(AuditGroup.MONEY),
  CASH_SPENT_WITHIN_LIMIT(AuditGroup.MONEY),
  CASH_MOVEMENT_APPROVED(AuditGroup.MONEY),
  CASH_MOVEMENT_REJECTED(AuditGroup.MONEY),
  CASH_ROUNDING_CHANGED(AuditGroup.MONEY, AuditField.AMOUNT),
  REFUND_APPROVED(AuditGroup.MONEY),
  REFUND_REJECTED(AuditGroup.MONEY),
  RETURN_APPROVED(AuditGroup.MONEY),
  RETURN_REJECTED(AuditGroup.MONEY),
  DEPOSIT_TAKEN(AuditGroup.MONEY),
  DEPOSIT_USED(AuditGroup.MONEY),
  DEPOSIT_RETURN_ASKED(AuditGroup.MONEY),
  DEPOSIT_KEPT(AuditGroup.MONEY),
  CHANNEL_PAYOUT_RECORDED(AuditGroup.MONEY),
  CHANNEL_PAYOUT_REVERSED(AuditGroup.MONEY),
  INVOICE_ASKED(AuditGroup.MONEY),
  INVOICE_BUYER_CHANGED(AuditGroup.MONEY),
  INVOICE_CANCELLED(AuditGroup.MONEY),
  INVOICE_RECORDED(AuditGroup.MONEY),
  INVOICE_CORRECTED(AuditGroup.MONEY),
  INVOICES_EXPORTED(AuditGroup.MONEY, AuditField.PERIOD),
  REVENUE_MARK_CHANGED(AuditGroup.MONEY),
  // ORDERS
  ITEM_CANCELLED(AuditGroup.ORDERS),
  ITEM_CANCELLED_FIRST(AuditGroup.ORDERS),
  ITEM_CANCEL_REJECTED(AuditGroup.ORDERS),
  DISCOUNT_REQUESTED(AuditGroup.ORDERS),
  DISCOUNT_APPROVED(AuditGroup.ORDERS),
  DISCOUNT_REJECTED(AuditGroup.ORDERS),
  DISCOUNT_REMOVED(AuditGroup.ORDERS),
  SURCHARGE_WAIVED(AuditGroup.ORDERS),
  CHANNEL_IMPORT_STARTED(AuditGroup.ORDERS),
  CHANNEL_ORDER_IMPORTED(AuditGroup.ORDERS),
  PRINTED_AGAIN(AuditGroup.ORDERS),
  SERIAL_RECORDED(AuditGroup.ORDERS),
  SERIAL_REMOVED(AuditGroup.ORDERS),
  CHAT_ORDER_CREATED(AuditGroup.ORDERS),
  WEB_ORDER_REJECTED(AuditGroup.ORDERS),
  WEB_ORDER_DRIVER_CHANGED(AuditGroup.ORDERS),
  WEB_ORDER_DELIVERED(AuditGroup.ORDERS),
  WEB_ORDER_RETURNED(AuditGroup.ORDERS),
  QUOTE_PRICE_LOWERED(AuditGroup.ORDERS),
  QUOTE_EXTENDED(AuditGroup.ORDERS),
  QUOTE_CLOSED(AuditGroup.ORDERS),
  RISK_ALERT_CONCLUDED(AuditGroup.ORDERS),
  // MENU
  MENU_ITEM_CREATED(AuditGroup.MENU),
  MENU_ITEM_CHANGED(AuditGroup.MENU),
  MENU_CATEGORY_CREATED(AuditGroup.MENU),
  MENU_CATEGORY_CHANGED(AuditGroup.MENU),
  OPTION_GROUP_CREATED(AuditGroup.MENU),
  OPTION_GROUP_CHANGED(AuditGroup.MENU),
  PRODUCT_CREATED(AuditGroup.MENU),
  PRODUCT_CHANGED(AuditGroup.MENU),
  PRICE_SCHEDULE_CREATED(AuditGroup.MENU),
  PRICE_SCHEDULE_CHANGED(AuditGroup.MENU),
  PRICE_GROUP_CREATED(AuditGroup.MENU),
  PRICE_GROUP_CHANGED(AuditGroup.MENU),
  STORE_PRICE_CHANGED(AuditGroup.MENU, AuditField.PRICE),
  CHANNEL_PRICE_CHANGED(AuditGroup.MENU, AuditField.PRICE),
  CHANNEL_LISTING_CHANGED(AuditGroup.MENU),
  CHANNEL_ITEM_MATCHED(AuditGroup.MENU),
  SOLD_OUT(AuditGroup.MENU),
  BACK_IN_STOCK(AuditGroup.MENU),
  OPTION_WITHHELD(AuditGroup.MENU),
  OPTION_OFFERED(AuditGroup.MENU),
  // STOCK
  STOCK_ITEM_CREATED(AuditGroup.STOCK),
  STOCK_ITEM_CHANGED(AuditGroup.STOCK),
  RECIPE_CHANGED(AuditGroup.STOCK),
  STOCK_DOCUMENT_CREATED(AuditGroup.STOCK),
  STOCK_DOCUMENT_APPROVED(AuditGroup.STOCK),
  STOCK_DOCUMENT_REJECTED(AuditGroup.STOCK),
  STOCK_TRANSFER_SENT(AuditGroup.STOCK),
  STOCK_TRANSFER_RECEIVED(AuditGroup.STOCK),
  STOCK_TRANSFER_CANCELLED(AuditGroup.STOCK),
  STOCK_BATCH_NOTED(AuditGroup.STOCK),
  STOCK_BATCH_REMOVED(AuditGroup.STOCK),
  PURCHASE_ORDERED(AuditGroup.STOCK),
  PURCHASE_CANCELLED(AuditGroup.STOCK),
  SUPPLIER_CREATED(AuditGroup.STOCK),
  SUPPLIER_CHANGED(AuditGroup.STOCK),
  SUPPLIER_BILLED(AuditGroup.STOCK),
  SUPPLIER_PAID(AuditGroup.STOCK),
  SUPPLIER_DEBT_ADJUSTED(AuditGroup.STOCK),
  // CUSTOMERS
  CUSTOMER_CREATED(AuditGroup.CUSTOMERS),
  CUSTOMER_CHANGED(AuditGroup.CUSTOMERS),
  CUSTOMER_ERASED(AuditGroup.CUSTOMERS),
  CUSTOMER_DEBT_CHARGE(AuditGroup.CUSTOMERS),
  CUSTOMER_DEBT_PAID(AuditGroup.CUSTOMERS),
  CUSTOMER_DEBT_RETURNED(AuditGroup.CUSTOMERS),
  CUSTOMER_DEBT_ADJUSTED(AuditGroup.CUSTOMERS),
  BILL_MEMBER_CHANGED(AuditGroup.CUSTOMERS),
  GROUP_PRICE_OFTEN(AuditGroup.CUSTOMERS),
  POINTS_ADJUSTED(AuditGroup.CUSTOMERS),
  POINTS_EARNED_OFTEN(AuditGroup.CUSTOMERS),
  LOYALTY_PROGRAM_CHANGED(AuditGroup.CUSTOMERS),
  VOUCHER_CREATED(AuditGroup.CUSTOMERS),
  VOUCHER_STOPPED(AuditGroup.CUSTOMERS),
  // PEOPLE
  MEMBER_INVITED(AuditGroup.PEOPLE),
  INVITATION_ACCEPTED(AuditGroup.PEOPLE),
  INVITATION_REVOKED(AuditGroup.PEOPLE),
  MEMBER_ACCESS_CHANGED(AuditGroup.PEOPLE),
  MEMBER_DISABLED(AuditGroup.PEOPLE),
  MEMBER_RENAMED(AuditGroup.PEOPLE),
  MEMBER_PROFILE_CHANGED(AuditGroup.PEOPLE),
  MEMBER_PHOTO_CHANGED(AuditGroup.PEOPLE),
  SHOP_ROLE_CREATED(AuditGroup.PEOPLE),
  SHOP_ROLE_CHANGED(AuditGroup.PEOPLE),
  COURIER_CREATED(AuditGroup.PEOPLE),
  COURIER_CHANGED(AuditGroup.PEOPLE),
  // SETTINGS
  SETTING_CHANGED(AuditGroup.SETTINGS),
  DAY_CLOSE_CHANGED(AuditGroup.SETTINGS),
  DISCOUNT_POLICY_CHANGED(AuditGroup.SETTINGS),
  REASONS_CHANGED(AuditGroup.SETTINGS),
  PRINT_TEMPLATE_CHANGED(AuditGroup.SETTINGS),
  LOGO_CHANGED(AuditGroup.SETTINGS),
  CONTACT_CHANGED(AuditGroup.SETTINGS),
  TRADE_CHANGED(AuditGroup.SETTINGS),
  STORE_CREATED(AuditGroup.SETTINGS),
  STORE_RENAMED(AuditGroup.SETTINGS),
  STORE_ADDRESS_CHANGED(AuditGroup.SETTINGS),
  STORE_PHONE_CHANGED(AuditGroup.SETTINGS),
  STORE_RECEIPT_NOTE_CHANGED(AuditGroup.SETTINGS),
  WEB_SHOP_CHANGED(AuditGroup.SETTINGS),
  WEB_SHOP_CODE_CHANGED(AuditGroup.SETTINGS),
  CONFIG_RESTORED(AuditGroup.SETTINGS),
  CONFIG_COPIED(AuditGroup.SETTINGS),
  TRAINING_STARTED(AuditGroup.SETTINGS),
  TRAINING_STOPPED(AuditGroup.SETTINGS),
  // SUPPORT
  TENANT_REGISTERED(AuditGroup.SUPPORT),
  TENANT_SUSPENDED(AuditGroup.SUPPORT),
  TENANT_REOPENED(AuditGroup.SUPPORT),
  PLAN_RECORDED(AuditGroup.SUPPORT),
  PLAN_VOIDED(AuditGroup.SUPPORT),
  SUPPORT_OPENED(AuditGroup.SUPPORT),
  SUPPORT_VIEWED(AuditGroup.SUPPORT),
  SUPPORT_ENDED(AuditGroup.SUPPORT),
  COMMISSION_RATE_CHANGED(AuditGroup.SUPPORT, AuditField.PERCENT),
  PARTNER_PAID(AuditGroup.SUPPORT),
  PARTNER_NOTE_ADDED(AuditGroup.SUPPORT),
  SHOP_TEMPLATE_SAVED(AuditGroup.SUPPORT),

  /** Loại việc danh mục chưa biết: vẫn hiện, không kèm nội dung. */
  OTHER(null);

  private final @Nullable AuditGroup group;

  /** Nghĩa của {@code from}, {@code to} khi chúng là một giá trị đơn. */
  private final AuditField value;

  AuditAction(@Nullable AuditGroup group) {
    this(group, AuditField.VALUE);
  }

  AuditAction(@Nullable AuditGroup group, AuditField value) {
    this.group = group;
    this.value = value;
  }

  AuditField value() {
    return value;
  }

  /** Lý do người vận hành viết không dành cho cửa hàng. */
  boolean showsReason() {
    return group != AuditGroup.SUPPORT;
  }

  static AuditAction of(String name) {
    return Arrays.stream(values()).filter(a -> a.name().equals(name)).findFirst().orElse(OTHER);
  }

  static List<String> namesIn(AuditGroup group) {
    return Arrays.stream(values()).filter(a -> a.group == group).map(Enum::name).toList();
  }
}
