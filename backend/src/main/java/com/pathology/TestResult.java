package com.pathology;
import jakarta.persistence.*;
@Entity public class TestResult {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @OneToOne(optional=false) @JoinColumn(name="order_id",unique=true) public TestOrder order;
 public String resultValue;
 @Column(length=2000) public String technicianNotes;
}
