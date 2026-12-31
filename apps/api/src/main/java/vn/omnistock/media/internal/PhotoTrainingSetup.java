package vn.omnistock.media.internal;

import java.util.List;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import vn.omnistock.tenancy.TrainingSetup;

@Component
@Order(TrainingSetup.PHOTOS)
class PhotoTrainingSetup implements TrainingSetup {
  @Override
  public List<Table> tables() {
    return List.of(Table.of("photo"));
  }
}
