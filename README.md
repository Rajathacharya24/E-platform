# NovaCart (E-platform)

A small e-commerce web application built with Spring Boot and a vanilla JavaScript
frontend. It ships with a product catalogue, session-based authentication, a
shopping cart, checkout, order history, and an admin console for managing
products and order statuses.

## Tech stack

- **Java 21** / **Spring Boot 3.5**
- **Spring Web** (REST API), **Spring Data JPA** (Hibernate)
- **Spring Validation** (`jakarta.validation`)
- **Spring Security Crypto** (BCrypt password hashing)
- **H2** embedded database (file-based)
- **HTML + CSS + vanilla JS** frontend served from `src/main/resources/static`

## Features

- Browse and search products by name/description, filter by category
- Register, sign in, and sign out with session cookies
- Shopping cart: add, update quantity, remove items, live totals
- Checkout that decrements stock and records an order
- Order history for shoppers; full order list for admins
- Admin product CRUD and order status management
- Automatic demo data seeding on first run

## Getting started

**The frontend and backend run as a single process.** Spring Boot serves the
REST API and the static `index.html`/CSS/JS from the same server, so there is no
separate frontend build or dev server. Start it once and open the app in your
browser.

### Prerequisites

- JDK 21+ (the build targets Java 21)
- Maven 3.9+

### Quick start (one command)

```bash
./run.sh
```

This script builds the jar if needed and starts the app. Then open
<http://localhost:8080>.

On Windows, use `bash run.sh` (Git Bash/WSL) or the Maven commands below.

### Run with Maven

```bash
mvn spring-boot:run
```

### Build and run a jar

```bash
mvn clean package
java -jar target/eplatform-0.0.1-SNAPSHOT.jar
```

### Where to go

| URL                              | What it is                    |
|----------------------------------|-------------------------------|
| <http://localhost:8080>          | Storefront (the frontend)     |
| <http://localhost:8080/h2-console> | H2 database console         |

By default the app stores data in `./data/eplatform` (H2 file database) and
exposes the H2 console at <http://localhost:8080/h2-console> (JDBC URL
`jdbc:h2:file:./data/eplatform`, user `sa`, empty password).

## Demo accounts

| Role  | Email           | Password   |
|-------|-----------------|------------|
| Admin | `admin@shop.com`| `Admin@123`|
| User  | `demo@shop.com` | `Demo@123` |

The admin account also sees the **Admin** tab in the UI.

## Configuration

Key settings live in `src/main/resources/application.properties`:

```properties
spring.datasource.url=jdbc:h2:file:./data/eplatform;AUTO_SERVER=TRUE
spring.jpa.hibernate.ddl-auto=update
server.port=8080
```

## API overview

All endpoints are under `/api` and use cookie-based sessions.

### Auth — `/api/auth`

| Method | Path        | Description                        |
|--------|-------------|------------------------------------|
| POST   | `/register` | Create an account and sign in      |
| POST   | `/login`    | Sign in                            |
| POST   | `/logout`   | Sign out (invalidates session)     |
| GET    | `/me`       | Current authenticated user         |

### Products — `/api/products`

| Method | Path           | Description                                  |
|--------|----------------|----------------------------------------------|
| GET    | `/`            | List products (`?search=&category=`)         |
| GET    | `/categories`  | List distinct categories                     |
| GET    | `/{id}`        | Get a product                                |
| POST   | `/`            | Create product *(admin)*                     |
| PUT    | `/{id}`        | Update product *(admin)*                     |
| DELETE | `/{id}`        | Delete product *(admin)*                     |

### Cart — `/api/cart` *(authenticated)*

| Method | Path        | Description                    |
|--------|-------------|--------------------------------|
| GET    | `/`         | Get the current cart           |
| POST   | `/`         | Add a product to the cart      |
| PUT    | `/{itemId}` | Update item quantity           |
| DELETE | `/{itemId}` | Remove an item from the cart   |

### Orders — `/api/orders` *(authenticated)*

| Method | Path             | Description                        |
|--------|------------------|------------------------------------|
| POST   | `/`              | Checkout the current cart          |
| GET    | `/`              | List orders (own orders or all for admins) |
| GET    | `/{id}`          | Get a single order                 |
| PUT    | `/{id}/status`   | Update order status *(admin)*      |

Valid order statuses: `PLACED`, `SHIPPED`, `DELIVERED`, `CANCELLED`.

## Project structure

```
src/main/java/com/eplatform
├── config/       # App config, seeding, exception handling
├── controller/   # REST controllers
├── dto/          # Request/response records
├── model/        # JPA entities
├── repository/   # Spring Data repositories
└── service/      # Business logic

src/main/resources
├── static/       # index.html, css/styles.css, js/app.js
└── application.properties
```

## License

See [LICENSE](LICENSE).
