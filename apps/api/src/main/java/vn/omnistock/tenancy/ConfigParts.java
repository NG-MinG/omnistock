package vn.omnistock.tenancy;

import java.util.List;

/** Các phần cấu hình của một module. Mỗi module có một bean, như {@link TrainingSetup}. */
@FunctionalInterface
public interface ConfigParts {
  List<ConfigPart<?>> all();
}
