package vn.omnistock.tenancy.internal;

import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * Số yêu cầu mỗi phút. Màn hình bếp và bàn tự hỏi lại vài giây một lần nên mức của người phải rộng.
 *
 * @param userPerMinute của một tài khoản, tính chung mọi máy đang mở
 * @param tenantPerMinute của cả quán
 * @param acceptPerMinute số lần thử nhận lời mời của một tài khoản
 * @param addressPerMinute của khách ở một địa chỉ IP; cả quán chung một Wi-Fi nên phải rộng
 * @param tablePerMinute của khách ở một bàn
 * @param photosPerMinute số ảnh tải về một địa chỉ IP; mở thực đơn lần đầu là vài chục ảnh một máy
 * @param pilotPerMinute số đăng ký thí điểm từ một địa chỉ IP (LND-1); một người chỉ gửi một lần
 * @param billPerMinute của khách ở một mã QR trên phiếu (EIN-1); điền một lần là xong
 * @param mapPerMinute lượt hỏi bản đồ của một điện thoại, vì mỗi lượt tốn tiền
 * @param mapAddressPerMinute như trên, của một địa chỉ IP; khóa điện thoại do khách tự đặt nên đây
 *     mới là cái chặn thật
 * @param guestsPerMinute của mọi khách trong một quán, tách khỏi phần của nhân viên
 */
@Validated
@ConfigurationProperties("omnistock.limits")
record LimitProperties(
    @Positive @DefaultValue("600") int userPerMinute,
    @Positive @DefaultValue("6000") int tenantPerMinute,
    @Positive @DefaultValue("10") int acceptPerMinute,
    @Positive @DefaultValue("3000") int addressPerMinute,
    @Positive @DefaultValue("300") int tablePerMinute,
    @Positive @DefaultValue("20") int billPerMinute,
    @Positive @DefaultValue("30") int mapPerMinute,
    @Positive @DefaultValue("120") int mapAddressPerMinute,
    @Positive @DefaultValue("6000") int guestsPerMinute,
    @Positive @DefaultValue("12000") int photosPerMinute,
    @Positive @DefaultValue("5") int pilotPerMinute) {}
