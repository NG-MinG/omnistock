package vn.omnistock.error.internal;

import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import vn.omnistock.error.BusinessException;

/** Mọi lỗi trả về theo RFC 9457, kèm {@code code} cố định cho client. */
@Slf4j
@RestControllerAdvice
class ApiExceptionHandler extends ResponseEntityExceptionHandler {
  record FieldProblem(String field, @Nullable String message) {}

  @ExceptionHandler
  ProblemDetail business(BusinessException e) {
    var status =
        switch (e.kind()) {
          case INVALID -> HttpStatus.BAD_REQUEST;
          case FORBIDDEN -> HttpStatus.FORBIDDEN;
          case NOT_FOUND -> HttpStatus.NOT_FOUND;
          case CONFLICT -> HttpStatus.CONFLICT;
        };
    return problem(status, e.code(), e.getMessage());
  }

  /**
   * Ràng buộc database là hàng rào cuối; trả 409 và không lộ tên bảng, tên khóa. Hai việc khóa chéo
   * nhau cũng vậy: bên bị hủy chưa ghi gì, gửi lại là được.
   */
  @ExceptionHandler({DataIntegrityViolationException.class, ConcurrencyFailureException.class})
  ProblemDetail dataConflict(DataAccessException e) {
    log.warn("Từ chối ghi: {}", e.getMostSpecificCause().getMessage());
    return problem(
        HttpStatus.CONFLICT,
        "DATA_CONFLICT",
        "Dữ liệu không hợp lệ hoặc vừa được người khác thay đổi");
  }

  @Override
  protected @Nullable ResponseEntity<Object> handleMethodArgumentNotValid(
      MethodArgumentNotValidException e,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    List<FieldProblem> errors =
        e.getFieldErrors().stream()
            .map(f -> new FieldProblem(f.getField(), f.getDefaultMessage()))
            .toList();
    var body = problem(status, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ");
    body.setProperty("errors", errors);
    return handleExceptionInternal(e, body, headers, status, request);
  }

  @Override
  protected @Nullable ResponseEntity<Object> handleHttpMessageNotReadable(
      HttpMessageNotReadableException e,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    var body = problem(status, "MALFORMED_REQUEST", "Không đọc được dữ liệu gửi lên");
    return handleExceptionInternal(e, body, headers, status, request);
  }

  private static ProblemDetail problem(
      HttpStatusCode status, String code, @Nullable String detail) {
    var problem = ProblemDetail.forStatusAndDetail(status, detail);
    problem.setProperty("code", code);
    return problem;
  }
}
