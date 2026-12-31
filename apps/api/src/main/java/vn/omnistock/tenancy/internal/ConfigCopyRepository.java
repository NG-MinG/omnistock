package vn.omnistock.tenancy.internal;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface ConfigCopyRepository extends JpaRepository<ConfigCopy, UUID> {}
