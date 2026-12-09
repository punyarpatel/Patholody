# Pathology Management
Local assessment demo: Angular 19, Spring Boot 3.4, Java 17, JPA and MySQL. No authentication; use fictional data only.

## Setup
Install JDK 17 or 21, Maven, Node 22 and MySQL 8. Start MySQL and run `CREATE DATABASE IF NOT EXISTS pathology_db;` in MySQL Workbench or the MySQL shell.

Terminal 1 (macOS/Linux):
```sh
cd backend
export DB_USERNAME=root
export DB_PASSWORD='your_mysql_password'
mvn spring-boot:run
```
Windows PowerShell: use `$env:DB_USERNAME='root'` and `$env:DB_PASSWORD='your_mysql_password'` instead of export. Hibernate creates tables automatically.

Terminal 2, from project root:
```sh
cd frontend
npm install
npm start
```
Open http://localhost:4200. Backend: http://localhost:8080/api/tests.

## Demo
Add a test (Hemoglobin, HB001, Blood, 13–17 g/dL, 150; illustrative range). Search for it. Create an order for a fictional patient with today's date. Select that pending order on Result Entry, enter a value and notes, save, and view the completed report. Refresh to verify persistence. Print / Save PDF is optional.

## Code flow
Angular App uses HttpClient through Api service. LabController receives requests; LabService validates and handles business logic; JPA repositories persist entities. PathologyTest has many TestOrders; TestOrder has at most one TestResult. Saving a result and completing the order occur in one transaction. The UI uses three tabbed screens in one standalone Angular component for simplicity.

## API
GET/POST /api/tests (GET supports ?search=...); POST /api/orders; GET /api/orders/today; GET /api/orders/pending; GET /api/orders/{id}; GET/POST /api/results; GET /api/results/order/{id}.

## Verification
Run `mvn clean package` in backend and `npm run build` in frontend. Source generated but not compiled or integration-tested in the generation environment. Requires local MySQL and dependency downloads. Not intended for production or real patient records.
