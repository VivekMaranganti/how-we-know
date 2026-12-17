// Jubo, the guide: a small hovering robot with a speech bubble.
const SPRITE = `
<svg viewBox="0 0 120 150" aria-hidden="true">
  <defs>
    <radialGradient id="jb-shell" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c9d3e6"/></radialGradient>
    <radialGradient id="jb-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient>
    <linearGradient id="jb-flame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bff4ff"/><stop offset=".5" stop-color="#5fd0ff"/><stop offset="1" stop-color="#5fd0ff" stop-opacity="0"/></linearGradient>
  </defs>
  <g class="jb-flame"><path d="M50 118 Q60 150 70 118 Z" fill="url(#jb-flame)"/></g>
  <g class="jb-arm jb-arm-l"><rect x="14" y="82" width="12" height="24" rx="6" fill="url(#jb-shell)" stroke="#8d9bb5" stroke-width="1.5"/></g>
  <g class="jb-arm jb-arm-r"><rect x="94" y="82" width="12" height="24" rx="6" fill="url(#jb-shell)" stroke="#8d9bb5" stroke-width="1.5"/></g>
  <ellipse cx="60" cy="96" rx="34" ry="24" fill="url(#jb-shell)" stroke="#8d9bb5" stroke-width="1.5"/>
  <circle class="jb-chest" cx="60" cy="98" r="6" fill="#ff8a3d"/>
  <line x1="60" y1="20" x2="60" y2="8" stroke="#8d9bb5" stroke-width="3" stroke-linecap="round"/>
  <circle class="jb-bulb-glow" cx="60" cy="7" r="10" fill="url(#jb-glow)"/>
  <circle class="jb-bulb" cx="60" cy="7" r="5" fill="#ffb347"/>
  <rect x="18" y="18" width="84" height="62" rx="26" fill="url(#jb-shell)" stroke="#8d9bb5" stroke-width="1.5"/>
  <rect x="28" y="28" width="64" height="42" rx="18" fill="#141a2e"/>
  <g class="jb-eyes" fill="#6ff0ff">
    <ellipse cx="46" cy="47" rx="6" ry="8"/><ellipse cx="74" cy="47" rx="6" ry="8"/>
  </g>
  <circle cx="48" cy="44" r="2" fill="#fff"/><circle cx="76" cy="44" r="2" fill="#fff"/>
  <ellipse cx="36" cy="58" rx="4" ry="2.5" fill="#ff7eb0" opacity=".7"/><ellipse cx="84" cy="58" rx="4" ry="2.5" fill="#ff7eb0" opacity=".7"/>
  <path class="jb-mouth" d="M54 59 Q60 64 66 59" stroke="#6ff0ff" stroke-width="2.5" fill="none" stroke-linecap="round"/>
</svg>`;

const STYLE = `
#jubo{position:absolute;left:14px;bottom:14px;display:flex;align-items:flex-end;gap:10px;max-width:min(440px,calc(100% - 28px));z-index:5;pointer-events:none}
#jubo[hidden]{display:none}
#jubo .jb-bot{width:92px;flex:none;cursor:pointer;pointer-events:auto;animation:jb-float 3s ease-in-out infinite;filter:drop-shadow(0 6px 14px #000a)}
#jubo .jb-bot svg{width:100%;display:block;overflow:visible}
#jubo .jb-bubble{position:relative;margin-bottom:58px;background:rgba(10,16,32,.55);-webkit-backdrop-filter:blur(10px) saturate(140%);backdrop-filter:blur(10px) saturate(140%);color:#eaf6ff;border:1px solid rgba(111,240,255,.42);border-radius:16px;padding:11px 14px 12px;font-size:15px;line-height:1.45;cursor:pointer;pointer-events:auto;box-shadow:0 0 18px rgba(111,240,255,.2),inset 0 0 16px rgba(111,240,255,.07);text-shadow:0 1px 2px rgba(0,0,0,.5);min-height:44px}
#jubo .jb-bubble::before{content:"";position:absolute;left:-7px;bottom:16px;width:12px;height:12px;background:rgba(10,16,32,.55);border-left:1px solid rgba(111,240,255,.42);border-bottom:1px solid rgba(111,240,255,.42);transform:rotate(45deg);clip-path:polygon(0 0,0 100%,100% 100%)}
#jubo .jb-name{display:block;font-size:12px;font-weight:700;color:#6ff0ff;margin-bottom:2px;letter-spacing:.02em}
#jubo .jb-choices{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}#jubo .jb-choices:empty{display:none}
#jubo .jb-choices button{background:rgba(111,240,255,.08);color:#eaf6ff;border:1px solid rgba(111,240,255,.5);border-radius:999px;padding:8px 14px;font:inherit;font-size:14px;min-height:40px;cursor:pointer}
#jubo .jb-choices button:hover,#jubo .jb-choices button:focus-visible{background:rgba(111,240,255,.22);box-shadow:0 0 12px rgba(111,240,255,.35);outline:none}
#jubo .jb-next{display:block;text-align:right;font-size:12px;color:rgba(234,246,255,.55);margin-top:4px}
#jubo .jb-eyes{transform-origin:60px 47px;animation:jb-blink 4.5s infinite}
#jubo .jb-bulb,#jubo .jb-chest{animation:jb-pulse 1.6s ease-in-out infinite}
#jubo .jb-bulb-glow{animation:jb-pulse 1.6s ease-in-out infinite;transform-origin:60px 7px}
#jubo .jb-flame{transform-origin:60px 118px;animation:jb-flicker .18s ease-in-out infinite alternate}
#jubo .jb-arm-l{transform-origin:20px 84px}#jubo .jb-arm-r{transform-origin:100px 84px}
#jubo.talking .jb-mouth{animation:jb-talk .22s ease-in-out infinite alternate}
#jubo.talking .jb-arm-r{animation:jb-wave .5s ease-in-out infinite alternate}
@keyframes jb-float{50%{transform:translateY(-8px)}}
@keyframes jb-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes jb-pulse{50%{opacity:.55}}
@keyframes jb-flicker{to{transform:scaleY(.75)}}
@keyframes jb-talk{to{d:path("M54 58 Q60 68 66 58")}}
@keyframes jb-wave{from{transform:rotate(0)}to{transform:rotate(-35deg)}}
#jubo.placed{bottom:auto;transform:translateY(-100%)}#jubo.placed .jb-bot{display:none}#jubo.placed .jb-bubble{margin-bottom:0}
#jubo.placed .jb-bubble::before{bottom:14px}
@media (max-width:800px){#jubo .jb-bot{width:64px}#jubo .jb-bubble{font-size:14px;margin-bottom:40px}}
@media (prefers-reduced-motion:reduce){#jubo *{animation:none!important}}
`;

export function createGuide(container) {
  document.head.append(Object.assign(document.createElement('style'), { textContent: STYLE }));
  const root = Object.assign(document.createElement('div'), { id: 'jubo', hidden: true });
  root.innerHTML = `<div class="jb-bot" role="button" tabindex="0" aria-label="Jubo, your guide">${SPRITE}</div>
    <div class="jb-bubble" role="status" aria-live="polite"><span class="jb-name">Jubo</span><span class="jb-text"></span><span class="jb-choices"></span><span class="jb-next"></span></div>`;
  container.append(root);
  const text = root.querySelector('.jb-text'), next = root.querySelector('.jb-next'), choices = root.querySelector('.jb-choices');

  let lines = [], index = 0, shown = 0, timer = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A line is a string, or { text, choices: [{ label, pick }], on() }.
  const lineText = (i) => (typeof lines[i] === 'string' ? lines[i] : lines[i]?.text ?? '');
  function render() {
    const line = lineText(index), item = lines[index];
    text.textContent = line.slice(0, shown);
    const typing = shown < line.length;
    root.classList.toggle('talking', typing);
    const options = !typing && item?.choices ? item.choices : [];
    if (choices.childElementCount !== options.length) {
      choices.replaceChildren(...options.map((c) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: c.label });
        b.onclick = (e) => { e.stopPropagation(); c.pick(); };
        return b;
      }));
    }
    next.textContent = typing || options.length ? '' : index < lines.length - 1 ? 'Tap for more ›' : '';
  }
  function type() {
    clearInterval(timer);
    choices.replaceChildren();
    const line = lineText(index);
    lines[index]?.on?.();   // a line can trigger something in the scene as it appears
    shown = reduced ? line.length : 0;
    render();
    timer = setInterval(() => {
      shown = Math.min(line.length, shown + 2);
      render();
      if (shown >= line.length) clearInterval(timer);
    }, 35);
  }
  function advance() {
    const line = lineText(index);
    if (shown < line.length) { clearInterval(timer); shown = line.length; render(); return; }
    if (lines[index]?.choices) return;
    if (index < lines.length - 1) { index++; type(); }
  }
  root.querySelector('.jb-bubble').onclick = advance;
  root.querySelector('.jb-bot').onclick = advance;
  root.querySelector('.jb-bot').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); advance(); } };

  return {
    say(...newLines) {
      lines = newLines.flat();
      index = 0;
      root.hidden = lines.length === 0;
      type();
    },
    hide() { clearInterval(timer); root.hidden = true; this.unplace(); },
    advance,
    get talking() { return root.classList.contains('talking'); },
    get shown() { return !root.hidden; },
    // Anchor the bubble at a pixel position in the view (its bottom-left corner); null goes back to the corner sprite.
    place(x, y) {
      root.classList.add('placed');
      const room = container.clientWidth - x - 12;
      root.style.left = `${Math.max(8, x)}px`;
      root.style.top = `${y}px`;
      root.style.maxWidth = `${Math.max(200, Math.min(440, room))}px`;
    },
    unplace() { root.classList.remove('placed'); root.style.left = root.style.top = root.style.maxWidth = ''; },
  };
}
