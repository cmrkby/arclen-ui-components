// Milliseconds on the shared, visibility-aware playback clock.
function ease(ms: number, from: number, to: number) {
  const t = Math.max(0, Math.min(1, (ms - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

export function mechanism(button: HTMLButtonElement) {
  const moving = (name: string) => button.querySelector<SVGElement>('[data-move="' + name + '"]')!;
  const keys = button.querySelectorAll<SVGElement>('[data-move="key"]');
  const cursor = moving('cursor'), trace = moving('timeline'), head = moving('playhead');
  const ring = moving('click'), form = moving('form'), action = moving('submit');
  const arrow = moving('arrow'), seal = moving('success'), tick = moving('check');
  const page = moving('sheet'), light = moving('lamp');
  const duration = cursor ? 1190 : keys.length ? 610 : form ? 1470 : 1370;
  let elapsed = duration;
  function show() {
    const at = (start: number, end: number) => ease(elapsed, start, end);
    const pulse = (a: number, b: number, c: number, d: number) => at(a, b) - at(c, d);
    if (cursor) {
      // Bring the pointer to the target, press around its tip, then resume playback.
      const travel = pulse(0, 260, 275, 560);
      const down = pulse(505, 588, 636, 756);
      const scale = 1 - down * 0.147;
      const seek = pulse(80, 385, 615, 1130);
      cursor.setAttribute('transform', 'translate(' + (42 + 21 * travel) + ' ' +
        (19 + 7 * travel + 1.4 * down) + ') scale(' + scale + ') translate(-42 -19)');
      ring.setAttribute('r', String(3 + 7 * at(595, 925)));
      ring.style.opacity = String(0.95 * pulse(580, 635, 655, 922));
      trace.setAttribute('transform', 'translate(32 0) scale(' + (1 - 0.69 * seek) + ' 1) translate(-32 0)');
      head.setAttribute('transform', 'translate(' + (-39 * 0.69 * seek) + ' 0)');
    } else if (keys.length) {
      // The cap and its stem travel together. A small rebound dies out on release.
      const press = 3.9 * pulse(30, 157, 256, 394) - 0.56 * pulse(385, 445, 445, 590);
      for (const key of keys) key.setAttribute('transform', 'translate(0 ' + press + ')');
    } else if (form) {
      const press = 1 - 0.12 * pulse(45, 158, 188, 283);
      const submit = pulse(198, 424, 1190, 1440);
      const done = pulse(321, 521, 1120, 1280);
      action.setAttribute('transform', 'translate(34 80.5) scale(' + press + ') translate(-34 -80.5)');
      arrow.setAttribute('transform', 'translate(' + (7 * pulse(158, 394, 485, 512)) + ' 0)');
      form.style.opacity = String(1 - submit);
      form.setAttribute('transform', 'translate(0 ' + (-5 * submit) + ')');
      const scale = 0.83 + 0.17 * done + 0.05 * pulse(369, 520, 520, 675);
      seal.style.opacity = String(done);
      seal.setAttribute('transform', 'translate(34 55) scale(' + scale + ') translate(-34 -55)');
      tick.setAttribute('stroke-dashoffset', String(1 - at(470, 738)));
    } else if (page) {
      // Rewind the previous sheet, then feed a fresh report in three short advances.
      const feed = 48 * at(0, 262) - 13 * at(307, 522) - 18 * at(565, 835) - 17 * at(880, 1210);
      page.setAttribute('transform', 'translate(0 ' + feed + ')');
      light.style.opacity = String(1 - 0.8 * (pulse(70, 145, 265, 325) + pulse(509, 556, 618, 682) + pulse(855, 910, 955, 1060)));
    }
  }
  return {
    button,
    start(force = false) {
      // Hover, focus and click may describe the same interaction.
      if (!force && elapsed < duration) return;
      elapsed = 0;
      show();
    },
    finish() {
      elapsed = duration;
      show();
    },
    step(dt: number) {
      if (elapsed >= duration) return false;
      elapsed = Math.min(duration, elapsed + dt);
      show();
      return elapsed < duration;
    },
  };
}
