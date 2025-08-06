package com.example.demo.service;

import java.util.Collections;
import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

import com.example.demo.entity.Customer;
import com.example.demo.repository.CustomerRepository;

@Service
public class CustomerService implements UserDetailsService{
	
	@Autowired
	private CustomerRepository customerRepo;
	
	@Autowired
	private BCryptPasswordEncoder pwdEncoder;
	
	public Customer saveCustomer(Customer c) {
		String Encoder = pwdEncoder.encode(c.getPassword());
		c.setPassword(Encoder);
		return customerRepo.save(c);
	}
	
	public Optional<Customer> getById(int id){
		return customerRepo.findById(id);
	}
	
	public List<Customer> getAll(){
		return customerRepo.findAll();
	}

	@Override
	public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
	Customer c = customerRepo.findByEmail(email);
		return new User(c.getEmail(),c.getPassword(),Collections.EMPTY_LIST);
	}

}
