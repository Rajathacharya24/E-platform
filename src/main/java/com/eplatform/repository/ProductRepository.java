package com.eplatform.repository;

import com.eplatform.model.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ProductRepository extends JpaRepository<Product, Long> {

    @Query("""
            select p from Product p
            where (:search is null or
                   lower(p.name) like lower(concat('%', :search, '%')) or
                   lower(p.description) like lower(concat('%', :search, '%')))
              and (:category is null or lower(p.category) = lower(:category))
            order by p.createdAt desc
            """)
    List<Product> search(@Param("search") String search, @Param("category") String category);

    @Query("select distinct p.category from Product p order by p.category")
    List<String> findDistinctCategories();
}
