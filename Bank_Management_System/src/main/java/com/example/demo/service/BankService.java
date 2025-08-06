package com.example.demo.service;

import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import com.example.demo.entity.Bank;
import com.example.demo.entity.Customer;
import com.example.demo.repository.BankRepository;
import com.example.demo.repository.CustomerRepository;

@Service
public class BankService {
	
	@Autowired
	private BankRepository bankRepo;
	
	@Autowired
    private CustomerRepository CustomerRepo;
	
	 public Bank deposit(int cid, double amount) {
	        Optional<Customer> customerOpt = CustomerRepo.findById(cid);
	        if (customerOpt.isEmpty()) {
	            throw new RuntimeException("Customer not found with ID: " + cid);
	        }

	        Customer customer = customerOpt.get();

	        Bank bank = bankRepo.findAll().stream()
	                .filter(b -> b.getCustomer().getCid() == cid)
	                .findFirst()
	                .orElse(new Bank());

	        // Update customer balance
	        double newBalance = customer.getAccount_balance() + amount;
	        customer.setAccount_balance(newBalance);
	        CustomerRepo.save(customer);

	        // Record transaction
	        bank.setCustomer(customer);
	        bank.setDeposit(amount);
	        bank.setWithdraw(0.0);

	        return bankRepo.save(bank);
}
	 
	 public Bank withdraw(int cid, double amount) {
	        Optional<Customer> customerOpt = CustomerRepo.findById(cid);
	        if (customerOpt.isEmpty()) {
	            throw new RuntimeException("Customer not found with ID: " + cid);
	        }

	        Customer customer = customerOpt.get();

	        if (customer.getAccount_balance() < amount) {
	            throw new RuntimeException("Insufficient balance");
	        }

	        Bank bank = bankRepo.findAll().stream()
	                .filter(b -> b.getCustomer().getCid() == cid)
	                .findFirst()
	                .orElse(new Bank());

	        // Update customer balance
	        double newBalance = customer.getAccount_balance() - amount;
	        customer.setAccount_balance(newBalance);
	        CustomerRepo.save(customer);

	        // Record transaction
	        bank.setCustomer(customer);
	        bank.setWithdraw(amount);
	        bank.setDeposit(0.0);

	        return bankRepo.save(bank);
	    }
	 
	 

}