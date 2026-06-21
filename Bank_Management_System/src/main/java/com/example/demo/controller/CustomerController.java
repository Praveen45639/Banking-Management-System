package com.example.demo.controller;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.demo.entity.Customer;
import com.example.demo.service.CustomerService;

@RestController
@RequestMapping("/customer")
@CrossOrigin(origins = "*")
public class CustomerController {
	
	@Autowired
	private CustomerService customerService;
	
	@Autowired
	AuthenticationManager authManager;
	
	@PostMapping("/register")
	public Customer saveCustomer(@RequestBody Customer c) {
		return customerService.saveCustomer(c);
	}
	
	@PostMapping("/login")
	public ResponseEntity<String> login(@RequestBody Customer c){
	UsernamePasswordAuthenticationToken token = new UsernamePasswordAuthenticationToken(c.getEmail(),c.getPassword());
	Authentication authenticate = authManager.authenticate(token);
	boolean status = authenticate.isAuthenticated();
	if(status) {
		return new ResponseEntity<String>("login successfull", HttpStatus.OK);
	}
	else {
	return new ResponseEntity<String>("login failed", HttpStatus.BAD_REQUEST);	
	}
	
	}
	
	@GetMapping("/getById/{cid}")
	public Optional<Customer> getById(@PathVariable int id){
		return customerService.getById(id);
	}
	
	@GetMapping("/getAll")
	public List<Customer> getAll(){
		return customerService.getAll();
	}

}
