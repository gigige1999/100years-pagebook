// 界面层：载入遮罩、章节题签、任务卡、图注卡片、提示条、翻页与声音按钮。只操作 DOM，不碰三维。
export function createUI() {
  const $ = (id) => document.getElementById(id);
  let lastTitle = '', lastN = 0;
  const el = {
    loading: $('loading'), bar: $('loadbar'), msg: $('loadmsg'),
    chapter: $('chapter'), chTitle: $('chtitle'), chSub: $('chsub'),
    task: $('task'), taskTitle: $('tasktitle'), taskBrief: $('taskbrief'), taskDots: $('taskdots'), taskLine: $('taskline'), taskReset: $('taskreset'),
    caption: $('caption'), capTitle: $('captitle'), capText: $('captext'), capClose: $('capclose'),
    hint: $('hint'), prev: $('prev'), next: $('next'), sound: $('sound'),
    gate: $('gate'), gateAcct: $('gateAcct'), gateGo: $('gateGo'), gateDone: $('gateDone'), gateClose: $('gateClose'),
  };
  const api = {
    el,
    progress(k, msg) {
      el.bar.style.width = `${Math.round(Math.max(0, Math.min(1, k)) * 100)}%`;
      if (msg) el.msg.textContent = msg;
    },
    ready() { el.loading.classList.add('gone'); },
    fail(msg) { el.loading.classList.remove('gone'); el.loading.classList.add('error'); el.msg.textContent = msg; },
    hint(text) { el.hint.textContent = text || ''; el.hint.classList.toggle('on', !!text); },
    chapter(title, sub) {
      el.chTitle.textContent = title || '';
      el.chSub.textContent = sub || '';
      el.chapter.classList.toggle('on', !!title);
    },
    /** 任务卡：{ title, brief, n, total, line, done }；传 null 收起。 */
    task(t) {
      if (!t) { el.task.classList.remove('on'); lastTitle = ''; lastN = 0; return; }
      el.taskTitle.textContent = t.title;
      el.taskBrief.textContent = t.brief;
      el.taskLine.textContent = t.line || '';
      const fresh = t.title === lastTitle && t.n > lastN;      // 进度前进的那一下：新点亮的点弹一下
      lastTitle = t.title; lastN = t.n;
      el.taskDots.textContent = '';
      for (let i = 0; i < t.total; i++) {
        const d = document.createElement('i');
        if (i < t.n) d.className = fresh && i === t.n - 1 ? 'on new' : 'on';
        el.taskDots.appendChild(d);
      }
      el.task.classList.toggle('done', !!t.done);
      el.task.classList.add('on');
    },
    /** 点错时任务卡抖一下。 */
    taskShake() { el.task.classList.remove('shake'); void el.task.offsetWidth; el.task.classList.add('shake'); },
    caption(c) {
      if (!c) { el.caption.classList.remove('on'); return; }
      el.capTitle.textContent = c.title;
      el.capText.textContent = c.text;
      el.caption.classList.add('on');
    },
    nav(canPrev, canNext) { el.prev.disabled = !canPrev; el.next.disabled = !canNext; },
    sound(on) { el.sound.classList.toggle('off', !on); },
    onPrev(fn) { el.prev.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); },
    onNext(fn) { el.next.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); },
    onClose(fn) { el.capClose.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); },
    onReset(fn) { el.taskReset.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); },
    onSound(fn) { el.sound.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); },
    /** 关注解锁弹层：on=显示 / 收起。 */
    gate(on) {
      el.gate.classList.toggle('on', !!on);
      el.gate.setAttribute('aria-hidden', on ? 'false' : 'true');
    },
    /** 容器里开不了外链，就不显示「去关注」那颗按钮，把唯一的自证按钮做成主按钮。 */
    gateCanOpen(canOpen) {
      el.gateGo.style.display = canOpen ? '' : 'none';
      el.gateDone.classList.toggle('primary', !canOpen);
      el.gateDone.classList.toggle('ghost', canOpen);
    },
    gateAcct(text) { if (el.gateAcct) el.gateAcct.textContent = text; },
    onGateGo(fn) { el.gateGo.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); },
    onGateDone(fn) { el.gateDone.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); },
    onGateClose(fn) { el.gateClose.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); },
    hide() { $('ui').style.display = 'none'; },
  };
  return api;
}
