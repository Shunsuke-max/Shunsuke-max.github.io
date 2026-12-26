import { turnArt } from './turns.mjs';
import { one, all, reduce } from './dom.mjs';

// Cue the actual lines, so short screens and translated rows keep their timing.
// Only the presentation changes. No choice, live region, focus or audio is involved.
export function revealReplies(group) {
  for (const [index, line] of all('.echo', group).entries()) {
    const art = turnArt(index === 1);
    art.classList.add('turn-art');
    line.append(art);
  }
  if (reduce.matches || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const branch = entry.target.parentElement;
      if (entry.intersectionRatio >= 0.2 || entry.boundingClientRect.top < 0) {
        branch.classList.remove('waiting');
      } else if (!entry.isIntersecting) {
        branch.classList.add('waiting');
      }
    }
  }, { threshold: [0, 0.2] });
  for (const line of all('.echo', group)) {
    line.parentElement.classList.add('waiting');
    observer.observe(line);
  }
}

// Reserve the taller of the two endings, even when translations wrap.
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
    // The rest of each preview is the exact line spoken in the recording.
    for (const line of all('.echo p', button.parentElement)) {
      const full = line.cloneNode(false);
      full.textContent = line.textContent;
      sam.append(full);
    }
    you.inert = sam.inert = true;
    one('#your-reply', result).append(you);
    one('#sam-reply', result).append(sam);
    button.addEventListener('click', () => select(button));
    return { button, you, sam };
  });

  let picked;
  const recall = one('#recall');
  const options = one('#options');
  const glosses = one('#glosses');
  const conversation = one('#dialogue');
  glosses.hidden = false;
  conversation.classList.add('english');
  glosses.addEventListener('click', () => {
    const english = conversation.classList.toggle('english');
    glosses.setAttribute('aria-pressed', !english);
  });
  const stop = setupVoice(() => picked?.dataset.voice);
  recall.hidden = false;
  recall.addEventListener('click', () => {
    const hidden = options.classList.toggle('recalling');
    recall.textContent = hidden ? '英語を表示' : '英語を隠す';
    for (const { button } of turns) {
      const phrase = one('[lang=en]', button).id;
      // aria-labelledby would otherwise include the visually hidden clue.
      button.setAttribute('aria-labelledby', hidden ? phrase + '-ja' : 'opening-line ' + phrase + ' ' + phrase + '-ja');
    }
  });

  // Keep a common opening so the visitor can compare just the intent.
  const alternate = one('.alternate', result);
  alternate.hidden = false;
  alternate.addEventListener('click', () => {
    select(turns.find(t => t.button !== picked).button, true);
  });
  function select(button, switchEnding = false) {
    if (choices.inert && !switchEnding) return;
    stop();
    recall.hidden = true;
    picked = button;
    alternate.textContent = picked.dataset.voice === 'a' ? '金曜に誘ってみる' : '送り出してみる';
    for (const turn of turns) turn.you.inert = turn.sam.inert = turn.button !== button;
    choices.inert = true;
    result.inert = false;
    answer.focus({ preventScroll: true });
    // Keep the entire exchange readable on short screens and at high zoom.
    answer.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  one('.retry', result).addEventListener('click', () => {
    stop();
    recall.hidden = false;
    result.inert = true;
    choices.inert = false;
    picked.focus({ preventScroll: true });
    choices.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  });
  revealReplies(options);
  exchange.hidden = false;
}

// One player, created by a click. No preload, voice recording or automatic
// playback on selection. Keep the same element for the rest of a conversation.
function setupVoice(choice) {
  const box = one('.conversation');
  const invite = one('[data-listen=invite]', box);
  const dialogue = one('[data-listen=dialogue]', box);
  const status = one('.voice-error', box);
  let current = null;
  function stop() {
    status.textContent = '';
    if (!current) return;
    const { button, audio } = current;
    current = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    delete box.dataset.turn;
    delete button.dataset.playing;
    invite.setAttribute('aria-label', 'Samの誘いを聞く');
    one('span', dialogue).textContent = '会話を聞く';
  }

  for (const button of [invite, dialogue]) {
    button.hidden = false;
    button.addEventListener('click', () => {
      const playing = current?.button === button;
      stop();
      if (playing) return;
      const audio = new Audio();
      const queue = [['opening', 'invite']];
      if (button === dialogue) {
        queue.push(['choice-' + choice(), 'you'], ['reply-' + choice(), 'sam']);
        one('span', button).textContent = '再生を止める';
      } else button.setAttribute('aria-label', '再生を止める');
      current = { button, audio };
      button.dataset.playing = 'true';
      function failed() {
        if (current?.audio !== audio) return;
        stop();
        status.textContent = '音声を再生できませんでした。もう一度お試しください。';
      }
      function next() {
        if (current?.audio !== audio) return;
        if (!queue.length) return stop();
        const [clip, turn] = queue.shift();
        box.dataset.turn = turn;
        audio.src = new URL('./audio/decline-' + clip + '.mp3', import.meta.url).href;
        audio.play().catch(failed);
      }
      audio.addEventListener('error', failed);
      audio.addEventListener('ended', next);
      next();
    });
  }
  document.addEventListener('play', stop, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.addEventListener('pagehide', stop);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    }).observe(box);
  }
  return stop;
}
