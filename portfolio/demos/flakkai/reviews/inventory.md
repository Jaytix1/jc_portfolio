# Code Review: Inventory.java

This is a **code fragment** (a single class without a main entry point), so I'll analyze what's provided. Good structure overall, but there are **3 significant issues** to address:

---

## 🐛 **Issue 1: Off-by-One Bug in `removeEmpty()`**

**WHAT:** When you remove an item from a list while iterating with an index-based loop, you skip the next element.

**WHY:** After `items.remove(i)`, the element at position `i+1` shifts down to position `i`. On the next iteration, `i` increments, so you skip checking that element.

**Example:**
```
items = [Item(qty=0), Item(qty=5), Item(qty=0)]
- i=0: Remove Item(qty=0) → list becomes [Item(qty=5), Item(qty=0)]
- i=1: Check Item(qty=0)... but wait, it's already at index 1 now!
- i=2: Loop ends. The second Item(qty=0) was checked, but missed!
```

**HOW TO FIX:**
Use `removeIf()` (cleaner) or iterate backwards (safer with traditional loops):

```java
// Option 1: Modern & Clean (recommended)
public void removeEmpty() {
    items.removeIf(item -> item.getQuantity() == 0);
}

// Option 2: Iterate backwards (if you need traditional loop)
public void removeEmpty() {
    for (int i = items.size() - 1; i >= 0; i--) {
        if (items.get(i).getQuantity() == 0) {
            items.remove(i);
        }
    }
}
```

---

## 🔴 **Issue 2: String Comparison Using `==` in `find()`**

**WHAT:** You're using `==` to compare strings instead of `.equals()`.

**WHY:** The `==` operator checks if two references point to the **same object in memory**, not if they have the same value. Two strings with identical content might be stored in different memory locations and fail the comparison.

```java
String sku1 = new String("ABC123");
String sku2 = new String("ABC123");
sku1 == sku2  // false (different objects)
sku1.equals(sku2)  // true (same value)
```

**HOW TO FIX:**
```java
public Item find(String sku) {
    for (Item item : items) {
        if (item.getSku().equals(sku)) {  // ✓ Use .equals()
            return item;
        }
    }
    return null;
}
```

---

## ⚠️ **Issue 3: String Concatenation Performance in `report()`**

**WHAT:** You're building the output string using `+=` in a loop.

**WHY:** In Java, strings are immutable. Each `+=` creates a **new string object** and copies the old content. With 100 items, you're doing ~100 string allocations and copies unnecessarily.

**HOW TO FIX:**
Use `StringBuilder` (designed for this exact purpose):

```java
public String report() {
    StringBuilder out = new StringBuilder();
    for (Item item : items) {
        out.append(item.getSku())
           .append(",")
           .append(item.getQuantity())
           .append("\n");
    }
    return out.toString();
}
```

This is a small list, so the performance hit is minimal here, but it's a good habit to build!

---

## ✅ **What You Did Well:**
- Clean constructor and use of `final` for immutability
- Good use of enhanced for-loops where appropriate
- Clear method names
- Proper null handling in `find()`

---

## 📋 **Summary Table:**

| Issue | Severity | Type | Fix |
|-------|----------|------|-----|
| `removeEmpty()` skip bug | 🔴 High | Bug | Use `removeIf()` or iterate backwards |
| `==` vs `.equals()` | 🔴 High | Bug | Change to `.equals()` |
| String `+=` loop | 🟡 Medium | Performance | Use `StringBuilder` |

Great foundation! Fix these three issues and this will be solid code. 🎯
