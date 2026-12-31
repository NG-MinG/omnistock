package vn.omnistock.ordering;

import java.util.UUID;
import vn.omnistock.tenancy.CurrentUser;

/** Đơn ở quầy vừa lập cho một khách đã chọn trước. Bên nghe chạy trong cùng transaction. */
public record BuyerNamed(CurrentUser user, UUID storeId, UUID orderId, UUID customerId) {}
