# Code Review: loadComments()

This is a **code snippet**, so I'm analyzing only what's provided. Here are the issues I found:

---

## 🔴 **Bug: Missing `await` on fetch()**

**WHAT:** The `fetch()` call is not awaited, so `res` is a Promise, not a Response object.

**WHY:** When you try to call `.json()` on a Promise, it will fail because Promises don't have a `.json()` method. This will cause a runtime error.

**HOW TO FIX:**
```javascript
const res = await fetch(`/api/posts/${postId}/comments`);
```

---

## 🔴 **Performance: DOM Thrashing with `innerHTML +=`**

**WHAT:** You're using `innerHTML +=` in a loop, which repeatedly reads and rewrites the entire DOM content.

**WHY:** Each iteration:
1. Reads the current HTML (expensive)
2. Concatenates the new element
3. Writes it all back to the DOM

For 100 comments, this means 100 DOM rewrites. Very inefficient.

**HOW TO FIX:**
```javascript
const fragments = comments.map((comment, i) => {
  const li = document.createElement('li');
  li.textContent = `${comment.author}: ${comment.text}`;
  li.onclick = () => showProfile(comment.author);
  return li;
});

fragments.forEach(li => list.appendChild(li));
```

Or use `DocumentFragment` for even better performance:
```javascript
const fragment = document.createDocumentFragment();
comments.forEach(comment => {
  const li = document.createElement('li');
  li.textContent = `${comment.author}: ${comment.text}`;
  li.onclick = () => showProfile(comment.author);
  fragment.appendChild(li);
});
list.appendChild(fragment);
```

---

## 🔴 **Security: XSS Vulnerability**

**WHAT:** Using template literals inside `innerHTML` can inject malicious code if `comment.author` or `comment.text` contain HTML/JavaScript.

**WHY:** If a comment contains `<img src=x onerror="alert('hacked')">`, it will execute as code instead of displaying as text.

**HOW TO FIX:**
Use `textContent` instead of `innerHTML` (see solution above), or escape HTML:
```javascript
const escapeHtml = (text) => {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
};

list.innerHTML += `<li>${escapeHtml(comments[i].author)}: ${escapeHtml(comments[i].text)}</li>`;
```

---

## 🟡 **Best Practice: Loop Variable Declaration**

**WHAT:** Using `var i` in a loop is outdated.

**WHY:** `var` is function-scoped (not block-scoped), which can cause bugs in closures and is considered legacy. Also, your closure captures `comments[i]` by reference, not value.

**HOW TO FIX:**
```javascript
comments.forEach((comment) => {
  // closure naturally captures the correct comment
  li.onclick = () => showProfile(comment.author);
});
```

---

## ✅ **What You Did Well**

- Using `async/await` for the fetch call (once fixed)
- Thinking about interactivity with the `onclick` handler
- Proper API endpoint structure

---

## **Recommended Complete Fix:**

```javascript
async function loadComments(postId) {
  const res = await fetch(`/api/posts/${postId}/comments`);
  const comments = await res.json();
  const list = document.querySelector('#comments');

  const fragment = document.createDocumentFragment();
  
  comments.forEach((comment) => {
    const li = document.createElement('li');
    li.textContent = `${comment.author}: ${comment.text}`; // Safe from XSS
    li.onclick = () => showProfile(comment.author);
    fragment.appendChild(li);
  });
  
  list.appendChild(fragment); // Single DOM write
}
```

This version fixes all three major issues! 🎯
