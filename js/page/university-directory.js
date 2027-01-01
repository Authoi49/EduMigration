    function renderDirectory() {
      const cBar = document.getElementById('country-filter-bar');
      const dBar = document.getElementById('degree-filter-bar');
      const mount = document.getElementById('directory-mount');
      if (!mount) return;
      const search = (document.getElementById('dir-global-search')?.value || '').toLowerCase();
      const activeCountryNames = [...new Set(EDU_DATA.universities.map(u => u.country))];

      if (cBar) {
        const matchedCountries = activeCountryNames.map(name => {
          const found = EDU_DATA.countries.find(c => c.name === name);
          return found || { name, iso: '', flag: '' };
        });
        const allCountries = [{ name: 'All', iso: '', flag: '🌍' }, ...matchedCountries];
        cBar.innerHTML = allCountries.map(c => `
          <button type="button" onclick="selectedCountry='${c.name}'; renderDirectory();" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${selectedCountry === c.name ? 'bg-cobalt-950 text-white border-cobalt-950' : 'bg-white text-slatecopy border-coolborder hover:border-azure-400'}">${renderFlagIcon(c.iso, c.name)}<span>${c.name}</span></button>
        `).join('');
      }
      if (dBar) {
        const degrees = ['All', 'Foundation', 'Bachelor', 'Masters', 'Diploma'];
        dBar.innerHTML = degrees.map(d => `
          <button type="button" onclick="selectedDegree='${d}'; renderDirectory();" class="px-3 py-1 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${selectedDegree === d ? 'bg-azure-500 text-white border-azure-500' : 'bg-white text-slatecopy border-coolborder hover:border-azure-400'}">${d}</button>
        `).join('');
      }

      const filtered = EDU_DATA.universities.filter(u => {
        const profile = (EDU_DATA.universityProfiles && EDU_DATA.universityProfiles[u.name]) || null;
        const matchC = selectedCountry === 'All' || u.country === selectedCountry;
        const matchD = selectedDegree === 'All' || (u.degrees || []).includes(selectedDegree);
        const matchS = !search
          || u.name.toLowerCase().includes(search)
          || u.country.toLowerCase().includes(search)
          || u.city.toLowerCase().includes(search)
          || (profile && profile.summary.toLowerCase().includes(search));
        return matchC && matchD && matchS;
      });

      mount.innerHTML = filtered.length ? filtered.map(u => {
        const profile = (EDU_DATA.universityProfiles && EDU_DATA.universityProfiles[u.name]) || null;
        const safeNameJs = String(u.name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        return `
        <article class="bg-white rounded-2xl border border-coolborder hover:border-azure-400 p-5 sm:p-6 shadow-cool-sm flex flex-col justify-between gap-4 transition-colors">
          <div class="space-y-2.5">
            <p class="text-xs font-medium text-azure-600">${u.country} <span aria-hidden="true">·</span> ${u.city}</p>
            <h3 class="font-display font-bold text-base sm:text-lg text-cobalt-950 leading-snug">${u.name}</h3>
            ${profile ? `<p class="text-xs sm:text-[13px] text-slatecopy leading-relaxed">${profile.summary}</p>` : ''}
            ${profile && profile.highlights ? `<p class="text-[11px] font-semibold text-tealbrand">${profile.highlights}</p>` : ''}
            <p class="text-xs text-slatecopy/90 pt-1">${(u.degrees || []).join(' · ')}</p>
          </div>
          <div class="flex items-center gap-2.5 pt-3 border-t border-coolborder">
            <button type="button" onclick="selectCourseForApply('${safeNameJs}', 'Study Abroad Consultation')" class="flex-1 btn-azure py-2 px-3 rounded-xl text-xs font-bold whitespace-nowrap">Apply / Consult</button>
            ${profile && profile.website ? `<a href="${profile.website}" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl bg-ice hover:bg-azure-50 border border-coolborder text-cobalt-950 text-xs font-semibold whitespace-nowrap transition-colors">Website &nearr;</a>` : ''}
          </div>
        </article>`;
      }).join('') : `<p class="col-span-full text-center text-sm text-slatecopy py-8">No universities matched your filter. Try selecting "All".</p>`;
    }

