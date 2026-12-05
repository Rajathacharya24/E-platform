package com.eplatform.config;

import com.eplatform.model.Product;
import com.eplatform.model.User;
import com.eplatform.repository.ProductRepository;
import com.eplatform.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;

@Configuration
public class DataInitializer {

    @Bean
    CommandLineRunner seedData(UserRepository userRepository,
                               ProductRepository productRepository,
                               PasswordEncoder passwordEncoder) {
        return args -> {
            if (!userRepository.existsByEmailIgnoreCase("admin@shop.com")) {
                User admin = new User();
                admin.setName("Store Admin");
                admin.setEmail("admin@shop.com");
                admin.setPasswordHash(passwordEncoder.encode("Admin@123"));
                admin.setRole("ADMIN");
                userRepository.save(admin);
            }

            if (!userRepository.existsByEmailIgnoreCase("demo@shop.com")) {
                User demo = new User();
                demo.setName("Demo Shopper");
                demo.setEmail("demo@shop.com");
                demo.setPasswordHash(passwordEncoder.encode("Demo@123"));
                demo.setRole("USER");
                userRepository.save(demo);
            }

            if (productRepository.count() > 0) {
                return;
            }

            seed(productRepository, "Aurora Wireless Headphones", "Noise-cancelling over-ear headphones with 40-hour battery life.", "129.99", "Electronics", 24, "headphones");
            seed(productRepository, "Pulse Smart Watch", "Fitness tracking, heart-rate monitor and AMOLED display.", "199.00", "Electronics", 18, "smartwatch");
            seed(productRepository, "Nimbus Bluetooth Speaker", "Portable 360-degree speaker with deep bass and waterproof body.", "59.50", "Electronics", 35, "speaker");
            seed(productRepository, "Everyday Cotton Tee", "Soft, breathable 100% cotton t-shirt for daily wear.", "19.99", "Fashion", 60, "tshirt");
            seed(productRepository, "Trailblazer Sneakers", "Lightweight running shoes with responsive cushioning.", "89.00", "Fashion", 27, "sneakers");
            seed(productRepository, "Heritage Canvas Backpack", "Durable 20L backpack with laptop sleeve and water bottle pocket.", "64.00", "Fashion", 22, "backpack");
            seed(productRepository, "Lumen Desk Lamp", "Dimmable LED desk lamp with warm and cool light modes.", "42.75", "Home", 30, "lamp");
            seed(productRepository, "Ceramic Pour-Over Set", "Hand-glazed ceramic dripper and 600ml carafe.", "38.90", "Home", 16, "coffee");
            seed(productRepository, "Zen Yoga Mat", "Non-slip 6mm mat made from recyclable TPE material.", "34.99", "Sports", 40, "yogamat");
            seed(productRepository, "Flex Dumbbell Pair", "Adjustable 2x10kg dumbbells with quick-lock collars.", "99.00", "Sports", 12, "dumbbells");
            seed(productRepository, "The Pragmatic Coder", "A practical guide to building maintainable software.", "27.50", "Books", 50, "book");
            seed(productRepository, "Atlas of Modern Design", "Illustrated history of design movements from 1900 to today.", "45.00", "Books", 20, "designbook");
        };
    }

    private void seed(ProductRepository repository, String name, String description, String price,
                      String category, int stock, String imageSeed) {
        Product product = new Product();
        product.setName(name);
        product.setDescription(description);
        product.setPrice(new BigDecimal(price));
        product.setCategory(category);
        product.setStock(stock);
        product.setImageUrl("https://picsum.photos/seed/" + imageSeed + "/640/480");
        repository.save(product);
    }
}
