package com.pathology;
import jakarta.persistence.*;
import java.time.LocalDate;
@Entity @Table(name="lab_orders") public class TestOrder {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(unique=true,nullable=false) public String orderNumber;
 public String patientName, phone, status;
 public LocalDate orderDate;
 @ManyToOne(optional=false) public PathologyTest test;
}
