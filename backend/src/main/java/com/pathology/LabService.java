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

    private static void applyTestFields(PathologyTest target, PathologyTest source) {
        require(source != null, "Test payload is required");
        require(
                filled(source.name) && filled(source.code) && filled(source.sampleType)
                        && filled(source.normalRange) && source.price != null && source.price.signum() >= 0,
                "All test fields are required and price must be non-negative"
        );
        target.name = clean(source.name);
        target.code = clean(source.code).toUpperCase();
        target.sampleType = clean(source.sampleType);
        target.normalRange = clean(source.normalRange);
        target.price = source.price;
    }

    public PathologyTest addTest(PathologyTest t) {
        PathologyTest entity = new PathologyTest();
        applyTestFields(entity, t);
        require(!tests.existsByCode(entity.code), "Test code already exists");
        return tests.save(entity);
    }

    public PathologyTest updateTest(Long id, PathologyTest t) {
        PathologyTest existing = tests.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Test not found"));
        applyTestFields(existing, t);
        require(!tests.existsByCodeAndIdNot(existing.code, id), "Test code already exists");
        return tests.save(existing);
    }

    public void deleteTest(Long id) {
        if (!tests.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Test not found");
        }
        if (orders.existsByTestId(id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot remove test because patient orders reference it"
            );
        }
        tests.deleteById(id);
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
