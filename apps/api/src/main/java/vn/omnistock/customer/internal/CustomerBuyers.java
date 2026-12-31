package vn.omnistock.customer.internal;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Buyers;

@Component
@RequiredArgsConstructor
class CustomerBuyers implements Buyers {
  private final CustomerRepository customers;

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Optional<UUID> priceGroup(UUID customerId) {
    var customer =
        customers
            .findById(customerId)
            .filter(c -> !c.erased())
            .orElseThrow(BusinessException::notFound);
    return Optional.ofNullable(customer.priceGroupId());
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public Map<UUID, String> names(Collection<UUID> customerIds) {
    return customers.findAllById(customerIds).stream()
        .filter(c -> !c.erased())
        .collect(Collectors.toMap(Customer::id, Customer::name));
  }
}
