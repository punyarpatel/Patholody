package com.pathology;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.time.LocalDate;
import java.util.List;
@RestController @RequestMapping("/api") @CrossOrigin(origins={"http://localhost:4200","http://127.0.0.1:4200"}) public class LabController {
 final LabService s; public LabController(LabService s){this.s=s;}
 @GetMapping("/tests") public List<PathologyTest> tests(@RequestParam(defaultValue="") String search){return s.tests().findByNameContainingIgnoreCase(search);}
 @PostMapping("/tests") public PathologyTest test(@RequestBody PathologyTest t){return s.addTest(t);}
 @PutMapping("/tests/{id}") public PathologyTest updateTest(@PathVariable Long id, @RequestBody PathologyTest t){return s.updateTest(id, t);}
 @DeleteMapping("/tests/{id}") @ResponseStatus(HttpStatus.NO_CONTENT) public void deleteTest(@PathVariable Long id){s.deleteTest(id);}
 @PostMapping("/orders") public TestOrder order(@RequestBody LabService.OrderInput in){return s.addOrder(in);}
 @GetMapping("/orders/today") public List<TestOrder> today(){return s.orders().findByOrderDateOrderByIdDesc(LocalDate.now());}
 @GetMapping("/orders/pending") public List<TestOrder> pending(){return s.orders().findByStatusOrderByIdDesc("PENDING");}
 @GetMapping("/orders/{id}") public TestOrder order(@PathVariable Long id){return s.order(id);}
 @PostMapping("/results") public TestResult result(@RequestBody LabService.ResultInput in){return s.addResult(in);}
 @GetMapping("/results") public List<TestResult> results(){return s.results().findAll();}
 @GetMapping("/results/order/{id}") public TestResult result(@PathVariable Long id){return s.results().findByOrderId(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Result not found"));}
}
