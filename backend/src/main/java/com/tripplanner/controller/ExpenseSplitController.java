package com.tripplanner.controller;

import com.tripplanner.dto.ExpenseSplitDtos.*;
import com.tripplanner.security.AuthUtils;
import com.tripplanner.service.ExpenseSplitService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/splits")
public class ExpenseSplitController {

    private final ExpenseSplitService expenseSplitService;

    public ExpenseSplitController(ExpenseSplitService expenseSplitService) {
        this.expenseSplitService = expenseSplitService;
    }

    @GetMapping
    public List<ExpenseSplitSummary> list() {
        return expenseSplitService.list(AuthUtils.currentUser());
    }

    @PostMapping
    public ExpenseSplitDetail create(@RequestBody UpsertExpenseSplitRequest request) {
        return expenseSplitService.create(AuthUtils.currentUser(), request);
    }

    @GetMapping("/{id}")
    public ExpenseSplitDetail get(@PathVariable String id) {
        return expenseSplitService.get(id, AuthUtils.currentUser());
    }

    @PutMapping("/{id}")
    public ExpenseSplitDetail update(@PathVariable String id, @RequestBody UpsertExpenseSplitRequest request) {
        return expenseSplitService.update(id, AuthUtils.currentUser(), request);
    }

    @DeleteMapping("/{id}")
    public Map<String, String> delete(@PathVariable String id) {
        expenseSplitService.delete(id, AuthUtils.currentUser());
        return Map.of("message", "deleted");
    }
}
