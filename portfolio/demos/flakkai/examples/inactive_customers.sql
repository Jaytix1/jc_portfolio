-- Customers who did not order in 2026
SELECT *
FROM customers
WHERE id NOT IN (
    SELECT customer_id
    FROM orders
    WHERE YEAR(order_date) = 2026
);
