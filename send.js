// Sends what was typed to the site owner through the Discord bot.
const form = document.getElementById('form');
const button = document.getElementById('go');
const statusLine = document.getElementById('status');
const input = document.getElementById('box');

input.addEventListener('paste', (event) => {
  event.preventDefault();
  const pastedText = event.clipboardData.getData('text');
  if (!pastedText) return;

  input.dataset.pastedText = pastedText;
  input.value = 'Pasted';
  input.classList.add('pasted');
});

input.addEventListener('keydown', (event) => {
  const replacesPastedText = event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete';
  if (input.dataset.pastedText && replacesPastedText) {
    delete input.dataset.pastedText;
    input.value = '';
    input.classList.remove('pasted');
  }
});

input.addEventListener('input', () => {
  if (input.value !== 'Pasted' || !input.dataset.pastedText) {
    delete input.dataset.pastedText;
    input.classList.remove('pasted');
  }
});
// VS Code's Live Server only shows the pages, so there we talk to the running bot directly.
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const api = isLocal && location.port !== '8420' ? 'http://127.0.0.1:8420' : '';

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = document.getElementById('box');
  const failed = "Your request wasn't sent. Please try again later.";
  button.disabled = true;
  statusLine.textContent = 'Sending...';
  try {
    const res = await fetch(`${api}/api/request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: form.dataset.tool, text: input.dataset.pastedText || input.value }),
    });
    const data = await res.json();
    if (res.ok) {
      statusLine.textContent = 'Sent! The owner of Heeka got your request.';
      input.value = '';
      delete input.dataset.pastedText;
      input.classList.remove('pasted');
    } else {
      statusLine.textContent = data.error || failed;
    }
  } catch {
    statusLine.textContent = failed;
  } finally {
    button.disabled = false;
  }
});
