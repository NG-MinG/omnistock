package vn.omnistock.risk.internal;

import java.util.Arrays;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/**
 * Những trường của nhật ký được phép ra khỏi máy chủ. Trường nào không có ở đây thì bị bỏ, nên một
 * module ghi thêm dữ liệu mới cũng không tự lộ ra màn hình.
 */
enum AuditField {
  VALUE("value"),
  PERIOD("period"),
  NAME("name"),
  ACTIVE("active"),
  PRICE("price"),
  PERCENT("percent"),
  /** Phần nghìn: 15 là 1,5%. */
  PERMILLE("permille"),
  /** Phần mười: 15 là nhân 1,5. */
  TENTHS("tenths"),
  MIN_BILL("minBill"),
  MAX_POINTS("maxPoints"),
  MIN_USE("minUse"),
  MAX_USE_PERCENT("maxUsePercent"),
  AMOUNT("amount"),
  REASON("reason"),
  NOTE("note"),
  ROLE("role"),
  ROLES("roles"),
  DENIED("denied"),
  KIND("kind"),
  UNIT("unit"),
  DESCRIPTION("description"),
  BARCODES("barcodes"),
  STATION("station"),
  AREA("area"),
  SURCHARGE("surcharge"),
  HOURLY_RATE("hourlyRate"),
  MINUTE_STEP("minuteStep"),
  MIN_SELECT("minSelect"),
  MAX_SELECT("maxSelect"),
  FIXED_PRICE("fixedPrice"),
  STARTS_ON("startsOn"),
  ENDS_ON("endsOn"),
  WARRANTY_MONTHS("warrantyMonths"),
  LOW_AT("lowAt"),
  TRACKS_EXPIRY("tracksExpiry"),
  OTHER_COST("otherCost"),
  CREDIT_LIMIT("creditLimit"),
  CREDIT_DAYS("creditDays"),
  TERM_DAYS("termDays"),
  TOTAL("total"),
  OPENING_CASH("openingCash"),
  EXPECTED("expected"),
  COUNTED("counted"),
  DIFFERENCE("difference"),
  OWED("owed"),
  RECEIVED("received"),
  DISCOUNT("discount"),
  /** Tổng theo giá kênh lúc nhập đơn từ file sàn. */
  LIST_TOTAL("listTotal"),
  SKIPPED("skipped"),
  /** Hàng của quán được ghép với mặt hàng trên sàn. */
  ITEM("item"),
  BILL_PRINTED("billPrinted"),
  QUANTITY("quantity"),
  NUMBER("number"),
  SYMBOL("symbol"),
  YEAR("year"),
  MARK("mark"),
  SOLD_BEFORE("soldBefore"),
  POINTS("points"),
  BILLS("bills"),
  GUESTS("guests"),
  TICKETS("tickets"),
  LAST_ORDER_MINUTES("lastOrderMinutes"),
  TICKET_ONLY("ticketOnly"),
  STARTS_AT("startsAt"),
  STARTED_AT("startedAt"),
  ENDED_AT("endedAt"),
  MINUTES("minutes"),
  TABLE("table"),
  EXPIRES_ON("expiresOn"),
  LOT("lot"),
  LAYOUT("layout"),
  HIDDEN("hidden"),
  PAPER("paper"),
  ACCEPTING("accepting"),
  DELIVERY("delivery"),
  BOOKING("booking"),
  FEE_BY("feeBy"),
  PLACE("place"),
  ZONES("zones"),
  DISTANCE_FEES("distanceFees"),
  ENABLED("enabled"),
  MONTHS("months"),
  MIN_SPENT("minSpent"),
  MIN_SUBTOTAL("minSubtotal"),
  MAX_USES("maxUses"),
  COMMISSION_PERCENT("commissionPercent"),
  WEEKLY_OFF("weeklyOff"),
  DAYS_OFF("daysOff"),
  MANAGER_PERCENT("managerPercent"),
  CASHIER_PERCENT("cashierPercent"),
  RULE("rule"),
  OUTCOME("outcome"),
  SECTION("section"),
  /** Các phần cấu hình đã trả về hay chép. */
  PARTS("parts"),
  UNTIL("until"),
  LINE("line"),
  FIELDS("fields"),
  USER("user"),
  CASHIER("cashier"),
  REQUESTED_BY("requestedBy"),
  CREATED_BY("createdBy"),
  SENT_BY("sentBy"),
  STORES("stores"),
  FROM_STORE("fromStore"),
  TO_STORE("toStore"),
  /** Tên các dòng trong một danh sách, như "Bia × 2". */
  LINES("lines");

  private static final Map<String, AuditField> BY_KEY =
      Arrays.stream(values()).collect(Collectors.toMap(f -> f.key, Function.identity()));

  private final String key;

  AuditField(String key) {
    this.key = key;
  }

  static @Nullable AuditField of(String key) {
    return BY_KEY.get(key);
  }
}
