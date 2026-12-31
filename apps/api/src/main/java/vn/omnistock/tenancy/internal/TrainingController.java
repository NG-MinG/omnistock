package vn.omnistock.tenancy.internal;

import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/training")
@RequiredArgsConstructor
class TrainingController {
  private final TrainingService service;

  @GetMapping
  TrainingService.Training getTraining(CurrentUser user) {
    return service.running(user);
  }

  @PutMapping("/{id}")
  TrainingService.TrainingShop startTraining(CurrentUser user, @PathVariable UUID id) {
    return service.start(user, id);
  }

  @PutMapping("/{id}/stopped")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void stopTraining(CurrentUser user, @PathVariable UUID id) {
    service.stop(user, id);
  }
}
