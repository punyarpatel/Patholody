package com.pathology;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface TestRepository extends JpaRepository<PathologyTest,Long>{ List<PathologyTest> findByNameContainingIgnoreCase(String name); boolean existsByCode(String code); boolean existsByCodeAndIdNot(String code, Long id); }
