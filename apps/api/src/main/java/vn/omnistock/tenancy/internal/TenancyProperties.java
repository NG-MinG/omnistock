package vn.omnistock.tenancy.internal;

import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * @param invitationLifetime thời hạn của một lời mời
 */
@Validated
@ConfigurationProperties("omnistock.tenancy")
record TenancyProperties(@NotNull @DefaultValue("72h") Duration invitationLifetime) {}
