// Fills the box from links like game-joiner.html#q=SomeName (used by the Discord bot).
const box = document.getElementById('box');

function fillBox() {
  const text = new URLSearchParams(location.hash.slice(1)).get('q');
  if (text) box.value = text;
}

fillBox();
addEventListener('hashchange', fillBox);