package vn.omnistock.customer;

import java.util.UUID;

/** Vừa xóa thông tin cá nhân của khách, đang giữ khóa khách. */
public record CustomerErased(UUID customerId, UUID by) {}
