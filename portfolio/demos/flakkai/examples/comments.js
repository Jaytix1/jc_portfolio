async function loadComments(postId) {
  const res = fetch(`/api/posts/${postId}/comments`);
  const comments = await res.json();
  const list = document.querySelector('#comments');

  for (var i = 0; i < comments.length; i++) {
    list.innerHTML += `<li>${comments[i].author}: ${comments[i].text}</li>`;
    list.lastElementChild.onclick = () => showProfile(comments[i].author);
  }
}
