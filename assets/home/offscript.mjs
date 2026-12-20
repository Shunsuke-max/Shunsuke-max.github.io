import { one, all } from './dom.mjs';

// Reserve the taller of the two endings, even when translations wrap.
// Only a deliberate choice reveals a reply. Scroll never answers for you.
export function setupOffscript() {
  const exchange = one('.exchange');
  const choices = one('.decide', exchange);
  const result = one('.exchange-end', exchange);
  const answer = one('.answer', result);
  const turns = all('.continuation', choices).map((button) => {
    const you = document.createElement('div');
    const words = one('[lang=en]', button);
    const ending = document.createElement('span');
    ending.lang = 'en';
    ending.textContent = words.textContent;
    const translation = document.createElement('p');
    translation.className = 'gloss';
    const followUp = document.createElement('span');
    followUp.textContent = one('.gloss', button).textContent;
    translation.append('今夜は無理なんだ。', followUp);
    you.append(ending, translation);
    const sam = document.createElement('div');
    sam.append(one('template', button).content.cloneNode(true));
    you.inert = sam.inert = true;
    one('#your-reply', result).append(you);
    one('#sam-reply', result).append(sam);
    button.addEventListener('click', () => select(button));
    return { button, you, sam };
  });

  let picked;
  function select(button) {
    if (choices.inert) return;
    picked = button;
    for (const turn of turns) turn.you.inert = turn.sam.inert = turn.button !== button;
    choices.inert = true;
    result.inert = false;
    answer.focus({ preventScroll: true });
    // Keep the entire exchange readable on short screens and at high zoom.
    answer.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  one('.retry', result).addEventListener('click', () => {
    result.inert = true;
    choices.inert = false;
    picked.focus({ preventScroll: true });
    choices.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  });
  exchange.hidden = false;
}
