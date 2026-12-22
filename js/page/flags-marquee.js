    function renderFlagIcon(iso, name) {
      if (!iso) return '<span aria-hidden="true">&#127757;</span>';
      return `<img src="https://flagcdn.com/w40/${iso}.png" alt="${name}" class="w-4 h-3 rounded-[2px] object-cover shrink-0 shadow-[0_0_0_1px_rgba(15,23,42,0.08)]" loading="lazy" />`;
    }

    function renderMarquee() {
      const cTrack = document.getElementById('marquee-countries');
      const sTrack = document.getElementById('marquee-services');
      const cItems = EDU_DATA.countries.map(c => `<span class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-ice border border-coolborder text-xs font-display font-bold text-cobalt-900 whitespace-nowrap">${renderFlagIcon(c.iso, c.name)}<span>${c.name}</span></span>`).join('');
      const sItems = EDU_DATA.services.map(s => `<span class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-azure-50 border border-azure-100 text-xs font-semibold text-azure-600 whitespace-nowrap">&bull; ${s}</span>`).join('');
      if (cTrack) cTrack.innerHTML = cItems + cItems;
      if (sTrack) sTrack.innerHTML = sItems + sItems;
    }

