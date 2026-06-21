package com.example.demo.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;

import com.example.demo.entity.Bank;
import com.example.demo.service.BankService;

@RestController
@RequestMapping("/bank")
@CrossOrigin(origins = "*")
public class BankController {
	
	@Autowired
	private BankService bankService;
	
	@PostMapping("/deposit/{cid}/{amount}")
    public Bank deposit(@PathVariable int cid, @PathVariable double amount) {
        return bankService.deposit(cid, amount);
    }

    @PostMapping("/withdraw/{cid}/{amount}")
    public Bank withdraw(@PathVariable int cid, @PathVariable double amount) {
        return bankService.withdraw(cid, amount);
    }
    
    @GetMapping("/getAll")
    public List<Bank> getAll() {
        return bankService.getAll();
    }
    
}
