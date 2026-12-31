package vn.omnistock;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.ResolvableType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/** Cũng ghi ra target/openapi.json để sinh client TypeScript. */
@TestPropertySource(properties = "springdoc.api-docs.enabled=true")
class OpenApiIT extends PostgresIT {
  @Autowired
  @Qualifier("requestMappingHandlerMapping")
  private RequestMappingHandlerMapping mappings;

  @Test
  void describesTheApiWithoutInternalParameters() throws Exception {
    var json =
        mvc.perform(get("/v3/api-docs"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8);
    assertThat(JsonPath.<Object>read(json, "$.paths['/api/v1/menu/items/{id}'].put")).isNotNull();
    assertThat(JsonPath.<List<String>>read(json, "$..parameters[*].name"))
        .contains("id", "storeId")
        .doesNotContain("user", "me", "operator");
    assertThat(JsonPath.<String>read(json, "$.components.securitySchemes.tenant.name"))
        .isEqualTo("X-Tenant-ID");
    // Client TypeScript dựa vào ba điều này: tên không trùng, trường nào luôn có, lỗi có dạng gì.
    assertThat(JsonPath.<List<String>>read(json, "$.paths[*][*].operationId"))
        .doesNotHaveDuplicates()
        .noneMatch(name -> name.matches(".*_\\d+"));
    assertThat(JsonPath.<List<String>>read(json, "$.components.schemas.StoreView.required"))
        .containsExactlyInAnyOrder("id", "name");
    assertThat(JsonPath.<List<String>>read(json, "$.components.schemas.ItemView.required"))
        .contains("id", "price")
        .doesNotContain("description", "version");
    assertThat(
            JsonPath.<List<String>>read(
                json, "$.components.schemas.ItemView.properties.description.type"))
        .contains("null");
    assertThat(JsonPath.<Object>read(json, "$.paths['/api/v1/menu'].get.responses.default"))
        .isNotNull();
    Files.writeString(Path.of("target/openapi.json"), json);
  }

  /** Hai record khác nhau mà cùng tên thì tài liệu chỉ giữ một, client sinh ra sai kiểu. */
  @Test
  void everyTypeInTheApiHasItsOwnName() {
    var seen = new HashSet<Class<?>>();
    for (var handler : mappings.getHandlerMethods().values()) {
      collect(ResolvableType.forMethodReturnType(handler.getMethod()), seen);
      for (int i = 0; i < handler.getMethod().getParameterCount(); i++) {
        collect(ResolvableType.forMethodParameter(handler.getMethod(), i), seen);
      }
    }
    assertThat(seen).hasSizeGreaterThan(100);
    assertThat(seen.stream().map(Class::getSimpleName)).doesNotHaveDuplicates();
  }

  private static void collect(ResolvableType type, Set<Class<?>> seen) {
    for (var inner : type.getGenerics()) {
      collect(inner, seen);
    }
    var raw = type.toClass();
    if (raw.isRecord() && raw.getName().startsWith("vn.omnistock") && seen.add(raw)) {
      for (var part : raw.getRecordComponents()) {
        collect(ResolvableType.forMethodReturnType(part.getAccessor()), seen);
      }
    }
  }

  @Test
  void openingTheDocsDoesNotOpenTheApi() throws Exception {
    mvc.perform(get("/api/v1/menu")).andExpect(status().isUnauthorized());
    mvc.perform(get("/api/v1/platform/tenants/x")).andExpect(status().isUnauthorized());
  }
}
