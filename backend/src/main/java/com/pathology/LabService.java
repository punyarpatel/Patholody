package com.pathology;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.UUID;

@Service
public class LabService {

    private final TestRepository tests;
    private final OrderRepository orders;
    private final ResultRepository results;

    public LabService(TestRepository tests, OrderRepository orders, ResultRepository results) {
        this.tests = tests;
        this.orders = orders;
        this.results = results;
    }

    public TestRepository tests() {
        return tests;
    }

    public OrderRepository orders() {
        return orders;
    }

    public ResultRepository results() {
        return results;
    }

    private static void require(boolean ok, String message) {
        if (!ok) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
    }

    private static boolean filled(String value) {
        return value != null && !value.isBlank();
    }

    private static String clean(String value) {
        return value == null ? null : value.trim();
    }

    public PathologyTest addTest(PathologyTest t) {
        require(t != null, "Test payload is required");
        require(
                filled(t.name) && filled(t.code) && filled(t.sampleType) && filled(t.normalRange)
                        && t.price != null && t.price.signum() >= 0,
                "All test fields are required and price must be non-negative"
        );
        t.id = null;
        t.name = clean(t.name);
        t.code = clean(t.code).toUpperCase();
        t.sampleType = clean(t.sampleType);
        t.normalRange = clean(t.normalRange);
        require(!tests.existsByCode(t.code), "Test code already exists");
        return tests.save(t);
    }

    public record OrderInput(String patientName, String phone, Long testId, LocalDate orderDate) {
    }

    public TestOrder addOrder(OrderInput in) {
        require(in != null, "Order payload is required");
        require(
                filled(in.patientName()) && filled(in.phone()) && in.testId() != null,
                "Patient name, phone number and pathology test are required"
        );
        String phone = clean(in.phone());
        require(phone.matches("^[0-9+\\-\\s()]{7,20}$"), "Enter a valid phone number (7 to 20 digits)");

        TestOrder order = new TestOrder();
        order.patientName = clean(in.patientName());
        order.phone = phone;
        order.test = tests.findById(in.testId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Test not found"));
        order.orderDate = in.orderDate() == null ? LocalDate.now() : in.orderDate();
        order.orderNumber = "LAB-" + UUID.randomUUID().toString().toUpperCase();
        order.status = "PENDING";
        return orders.save(order);
    }

    public record ResultInput(Long orderId, String resultValue, String technicianNotes) {
    }

    @Transactional
    public TestResult addResult(ResultInput in) {
        require(in != null, "Result payload is required");
        require(
                in.orderId() != null && filled(in.resultValue()),
                "Pending order and result value are required"
        );
        TestOrder order = order(in.orderId());
        require("PENDING".equals(order.status), "Order already completed");

        TestResult result = new TestResult();
        result.order = order;
        result.resultValue = clean(in.resultValue());
        result.technicianNotes = filled(in.technicianNotes()) ? clean(in.technicianNotes()) : "";
        order.status = "COMPLETED";
        orders.save(order);
        return results.save(result);
    }

    public TestOrder order(Long id) {
        return orders.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Order not found"));
    }
}
