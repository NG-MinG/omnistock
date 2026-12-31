package vn.omnistock.dining.internal;

import java.util.UUID;

/** Bàn tìm được từ mã QR. Không phải entity, để sau đó khóa dòng thì đọc được giá trị mới. */
record TableRef(UUID id, UUID storeId, String name) {}
