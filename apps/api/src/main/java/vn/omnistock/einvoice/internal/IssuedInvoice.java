package vn.omnistock.einvoice.internal;

import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDate;

/**
 * Hóa đơn đã xuất ở phần mềm khác. Ký hiệu 7 ký tự gồm cả mẫu số, số tối đa 8 chữ số: nguồn ở
 * docs/04-phap-ly-tuan-thu.md, mục 3.
 */
@Embeddable
record IssuedInvoice(
    @NotNull
        @Pattern(regexp = "[1-9][CK]\\d{2}[A-Z]{3}", message = "Ký hiệu có 7 ký tự, như 1C26TAA")
        String symbol,
    @NotNull @Min(1) @Max(99_999_999) Integer number,
    @NotNull LocalDate issuedOn) {}
