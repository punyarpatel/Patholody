package com.pathology;
import jakarta.persistence.*;
import java.math.BigDecimal;
@Entity public class PathologyTest {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(nullable=false) public String name;
 @Column(nullable=false,unique=true) public String code;
 public String sampleType, normalRange;
 @Column(precision=12,scale=2) public BigDecimal price;
}
