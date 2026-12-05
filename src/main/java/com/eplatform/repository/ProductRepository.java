package com.eplatform.repository;

import com.eplatform.model.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface ProductRepository extends JpaRepository<Product, Long> {

    List<Product> findByNameContainingIgnoreCaseOrCategoryContainingIgnoreCase(String name, String category);

    List<Product> findByCategoryIgnoreCase(String category);

    @Query("select distinct p.category from Product p order by p.category")
    List<String> findDistinctCategories();
}
