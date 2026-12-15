// Loaded only for published stories. Reading and transcripts work without JavaScript.
(() => {
  const track = window.EvisorTrack;
  for (const group of document.querySelectorAll('[data-stories]')) {
    const articles = [...group.querySelectorAll('.story')];
    const nav = group.querySelector('.story-nav');
    if (nav) {
      let current = 0;
      const show = (n, direction) => {
        current = (n + articles.length) % articles.length;
        articles.forEach((story, i) => {
          story.hidden = i !== current;
          if (story.hidden) story.querySelector('video')?.pause();
        });
        const status = nav.querySelector('[role=status]');
        status.textContent = current + 1 + ' of ' + articles.length;
        const context = document.createElement('span');
        context.className = 'sr-only';
        context.textContent = ' — ' + articles[current].querySelector('h3').textContent;
        status.append(context);
        if (direction) track('story_change', { direction });
      };
      const [prev, next] = nav.querySelectorAll('button');
      prev.onclick = () => show(current - 1, 'previous');
      next.onclick = () => show(current + 1, 'next');
      nav.onkeydown = (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          (e.key === 'ArrowLeft' ? prev : next).click();
        }
      };
      show(0);
      group.querySelector('.story-stack').classList.add('cycling');
    }
  }
  for (const button of document.querySelectorAll('[data-film]')) {
    const box = button.closest('.story-film');
    const status = box.querySelector('[role=status]');
    const transcript = box.querySelector('details');
    // Record each stage once per clip on this page. No subject, URL or device identifiers.
    const observed = new Set();
    function stage(name, data) {
      if (observed.has(name)) return;
      observed.add(name);
      track(name, data);
    }
    let active;
    button.onclick = () => {
      if (active) return;
      stage('testimonial_attempt');
      const video = document.createElement('video');
      active = video;
      video.controls = true;
      video.playsInline = true;
      video.preload = 'none';
      video.poster = button.querySelector('img').src;
      video.setAttribute('aria-label', button.querySelector('span').textContent);
      const captions = document.createElement('track');
      Object.assign(captions, {
        kind: 'captions',
        label: 'English',
        srclang: 'en',
        default: true,
        src: button.dataset.captions,
      });
      video.append(captions);
      button.hidden = true;
      button.after(video);
      video.focus({ preventScroll: true });
      let timeout;
      function fail(reason) {
        if (active !== video) return;
        stage('testimonial_unavailable', { reason });
        clearTimeout(timeout);
        timeout = null;
        active = null;
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
        button.hidden = false;
        button.querySelector('span').textContent = 'Try the clip again';
        status.textContent = 'The clip couldn’t load. The transcript is open below.';
        transcript.open = true;
      }
      function waiting() {
        if (active !== video) return;
        if (timeout) return;
        status.textContent = 'Loading clip. You can read the transcript below.';
        timeout = setTimeout(() => fail('timeout'), 12000);
      }
      captions.onerror = () => fail('captions');
      video.onerror = () => fail('media');
      video.onwaiting = waiting;
      video.onstalled = () => {
        if (!video.paused && video.readyState < 3) waiting();
      };
      video.onplay = () => {
        if (video.readyState < 3) waiting();
      };
      video.onplaying = () => {
        clearTimeout(timeout);
        timeout = null;
        if (active !== video) return;
        status.textContent = '';
        stage('testimonial_play');
      };
      video.onpause = () => {
        clearTimeout(timeout);
        timeout = null;
        if (active === video) status.textContent = '';
      };
      video.src = button.dataset.film;
      waiting();
      video.play().catch((e) => {
        if (active !== video) return;
        if (e.name === 'NotAllowedError') {
          clearTimeout(timeout);
          timeout = null;
          stage('testimonial_blocked');
          status.textContent = 'Press Play on the video to start. You can also read the transcript.';
          transcript.open = true;
        } else if (e.name !== 'AbortError' || !video.paused) fail('rejected');
      });
    };
    const pause = () => active?.pause();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause();
    });
    window.addEventListener('pagehide', pause);
  }
})();
