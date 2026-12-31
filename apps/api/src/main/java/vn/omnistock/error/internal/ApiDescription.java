package vn.omnistock.error.internal;

import io.swagger.v3.core.converter.AnnotatedType;
import io.swagger.v3.core.converter.ModelConverter;
import io.swagger.v3.core.converter.ModelConverterContext;
import io.swagger.v3.core.util.Json;
import io.swagger.v3.oas.models.media.ArraySchema;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import java.util.Iterator;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Làm mô tả API đủ chính xác để sinh client: trường nào luôn có, lỗi có dạng gì. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnBooleanProperty("springdoc.api-docs.enabled")
class ApiDescription {
  private static final String SCHEMAS = "#/components/schemas/";

  @Bean
  ModelConverter nullabilityFromRecords() {
    return new NullabilityConverter();
  }

  @Bean
  OpenApiCustomizer problemResponses() {
    return api -> {
      api.getComponents().addSchemas("Problem", problem());
      var content =
          new Content()
              .addMediaType(
                  "application/problem+json",
                  new MediaType().schema(new Schema<>().$ref(SCHEMAS + "Problem")));
      var response =
          new ApiResponse()
              .description("Lỗi. 401 và 403 có thể không có nội dung")
              .content(content);
      api.getPaths()
          .values()
          .forEach(path ->
              path.readOperations()
                  .forEach(o -> o.getResponses().addApiResponse("default", response)));
    };
  }

  private static Schema<?> problem() {
    var field =
        new ObjectSchema()
            .addProperty("field", new StringSchema())
            .addProperty("message", new StringSchema());
    return new ObjectSchema()
        .addProperty("code", new StringSchema())
        .addProperty("detail", new StringSchema())
        .addProperty("errors", new ArraySchema().items(field));
  }

  /** Thành phần record không ghi {@code @Nullable} thì luôn có, giống quy ước trong code Java. */
  private static class NullabilityConverter implements ModelConverter {
    @Override
    public @Nullable Schema<?> resolve(
        AnnotatedType type, ModelConverterContext context, Iterator<ModelConverter> chain) {
      var schema = chain.hasNext() ? chain.next().resolve(type, context, chain) : null;
      var raw = Json.mapper().constructType(type.getType()).getRawClass();
      if (schema == null || !raw.isRecord()) {
        return schema;
      }
      var ref = schema.get$ref();
      var model =
          ref == null ? schema : context.getDefinedModels().get(ref.substring(SCHEMAS.length()));
      if (model != null && model.getProperties() != null) {
        describe(raw, model);
      }
      return schema;
    }

    private static void describe(Class<?> raw, Schema<?> model) {
      for (var component : raw.getRecordComponents()) {
        var name = component.getName();
        var property = model.getProperties().get(name);
        if (property == null) {
          continue;
        }
        var required = model.getRequired();
        if (component.getAnnotatedType().isAnnotationPresent(Nullable.class)) {
          property.addType("null");
        } else if (required == null || !required.contains(name)) {
          model.addRequiredItem(name);
        }
      }
    }
  }
}
