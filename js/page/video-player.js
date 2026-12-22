    function parseYouTubeUrl(url) {
      if (!url) return null;
      const isShort = url.includes('/shorts/');
      let id = '';
      const shortMatch = url.match(/\/shorts\/([a-zA-Z0-9_-]{6,})/);
      const beMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/);
      const vMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{6,})/);
      if (shortMatch) id = shortMatch[1];
      else if (beMatch) id = beMatch[1];
      else if (vMatch) id = vMatch[1];
      return id ? { id, isShort } : null;
    }

    function openVideoModal(title, url) {
      const parsed = parseYouTubeUrl(url);
      if (!parsed) return;
      const modal = document.getElementById('video-modal');
      const box = document.getElementById('video-modal-box');
      const wrap = document.getElementById('video-iframe-wrap');
      document.getElementById('video-modal-title').textContent = title;
      if (parsed.isShort) {
        box.className = 'bg-cobalt-950 rounded-3xl border border-white/15 shadow-2xl w-full max-w-sm overflow-hidden';
        wrap.className = 'relative w-full aspect-[9/16] bg-black max-h-[75vh]';
      } else {
        box.className = 'bg-cobalt-950 rounded-3xl border border-white/15 shadow-2xl w-full max-w-2xl overflow-hidden';
        wrap.className = 'relative w-full aspect-video bg-black';
      }
      wrap.innerHTML = `<iframe class="absolute inset-0 w-full h-full" src="https://www.youtube-nocookie.com/embed/${parsed.id}?autoplay=1&rel=0" title="${title}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      modal.classList.remove('hidden');
    }

    function closeVideoModal() {
      const modal = document.getElementById('video-modal');
      const wrap = document.getElementById('video-iframe-wrap');
      if (wrap) wrap.innerHTML = '';
      if (modal) modal.classList.add('hidden');
    }

