# Code Review: SQL Query for Inactive Customers

## Overall Assessment
This is a **solid foundational query** that correctly identifies customers with no orders in 2026. However, there are some important considerations for production use.

---

## Issues Found

### 1. **Performance Issue: NULL Handling in Subquery** ⚠️
**WHAT:** If the `orders` table contains any NULL values in the `customer_id` column, the `NOT IN` subquery will return **no results**, even for valid customers.

**WHY:** In SQL, `NOT IN (list_containing_NULL)` evaluates to `UNKNOWN` (not `TRUE`), so rows are excluded from results. This is a common SQL gotcha.

**HOW TO FIX:**
```sql
-- Option 1: Use NOT EXISTS (recommended - better performance)
SELECT *
FROM customers c
WHERE NOT EXISTS (
    SELECT 1
    FROM orders o
    WHERE o.customer_id = c.id
    AND YEAR(o.order_date) = 2026
);

-- Option 2: Explicitly exclude NULLs
SELECT *
FROM customers
WHERE id NOT IN (
    SELECT customer_id
    FROM orders
    WHERE YEAR(order_date) = 2026
    AND customer_id IS NOT NULL
);
```

**Why Option 1 is better:** `NOT EXISTS` is typically faster on large datasets and handles NULLs naturally.

---

### 2. **Performance Issue: Function on Column** ⚠️
**WHAT:** Using `YEAR(order_date)` on every row in the subquery prevents the database optimizer from using an index on `order_date`.

**WHY:** Function calls disable index usage, forcing a full table scan of the orders table.

**HOW TO FIX:**
```sql
-- Use date range instead
SELECT *
FROM customers c
WHERE NOT EXISTS (
    SELECT 1
    FROM orders o
    WHERE o.customer_id = c.id
    AND o.order_date >= '2026-01-01'
    AND o.order_date < '2027-01-01'
);
```

---

### 3. **Best Practice: SELECT * is Vague** 💡
**WHAT:** Returning all columns with `SELECT *` doesn't tell the reader which fields are actually needed.

**WHY:** It's unclear what data the caller expects, makes debugging harder, and returns unnecessary data (performance/bandwidth).

**HOW TO FIX:**
```sql
-- Be explicit
SELECT id, name, email, phone
FROM customers c
WHERE NOT EXISTS (
    SELECT 1
    FROM orders o
    WHERE o.customer_id = c.id
    AND o.order_date >= '2026-01-01'
    AND o.order_date < '2027-01-01'
);
```

---

## Recommended Final Version

```sql
-- Customers with no orders in 2026
SELECT id, name, email, phone
FROM customers c
WHERE NOT EXISTS (
    SELECT 1
    FROM orders o
    WHERE o.customer_id = c.id
    AND o.order_date >= '2026-01-01'
    AND o.order_date < '2027-01-01'
);
```

**Improvements:**
✅ Handles NULL values correctly  
✅ Can use index on `order_date`  
✅ Explicit column selection  
✅ Comment explains intent  

---

## Summary
Your query logic is correct, but implementing these changes will make it **more reliable and performant** in production! 🚀
