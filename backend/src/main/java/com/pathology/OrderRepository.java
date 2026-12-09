package com.pathology;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
public interface OrderRepository extends JpaRepository<TestOrder,Long>{ List<TestOrder> findByOrderDateOrderByIdDesc(LocalDate date); List<TestOrder> findByStatusOrderByIdDesc(String status); boolean existsByTestId(Long testId); }
