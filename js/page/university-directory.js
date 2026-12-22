    function renderDirectory() {
      const cBar = document.getElementById('country-filter-bar');
      const dBar = document.getElementById('degree-filter-bar');
      const mount = document.getElementById('directory-mount');
      if (!mount) return;
      const search = (document.getElementById('dir-global-search')?.value || '').toLowerCase();

      if (cBar) {
        const allCountries = [{ name: 'All', iso: '', flag: '🌍' }, ...EDU_DATA.countries];
        cBar.innerHTML = allCountries.map(c => `
          <button type="button" onclick="selectedCountry='${c.name}'; renderDirectory();" class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${selectedCountry === c.name ? 'bg-cobalt-950 text-white border-cobalt-950' : 'bg-white text-slatecopy border-coolborder hover:border-azure-400'}">${renderFlagIcon(c.iso, c.name)}<span>${c.name}</span></button>
        `).join('');
      }
      if (dBar) {
        const degrees = ['All', 'Foundation', 'Bachelor', 'Masters', 'Diploma'];
        dBar.innerHTML = degrees.map(d => `
          <button type="button" onclick="selectedDegree='${d}'; renderDirectory();" class="px-3 py-1 rounded-xl text-xs font-semibold border transition-colors ${selectedDegree === d ? 'bg-azure-500 text-white border-azure-500' : 'bg-white text-slatecopy border-coolborder'}">${d}</button>
        `).join('');
      }

      const filtered = EDU_DATA.universities.filter(u => {
        const matchC = selectedCountry === 'All' || u.country === selectedCountry;
        const matchD = selectedDegree === 'All' || u.degrees.includes(selectedDegree);
        const matchS = !search || u.name.toLowerCase().includes(search) || u.country.toLowerCase().includes(search) || u.city.toLowerCase().includes(search);
        return matchC && matchD && matchS;
      });

      mount.innerHTML = filtered.length ? filtered.map(u => `
        <div class="bg-white rounded-3xl border border-coolborder p-5 shadow-cool-sm flex flex-col justify-between gap-4">
          <div>
            <span class="px-2.5 py-1 rounded-full bg-azure-50 text-azure-600 text-[11px] font-bold">${u.country} &bull; ${u.city}</span>
            <h3 class="font-display font-bold text-base text-cobalt-950 mt-2.5">${u.name}</h3>
            <p class="text-xs text-slatecopy mt-1">${u.degrees.join(' • ')}</p>
          </div>
          <div class="flex items-center gap-2 pt-3 border-t border-coolborder">
            <button type="button" onclick="selectCourseForApply('${u.name.replace(/'/g, "\\'")}', 'Study Abroad Consultation')" class="flex-1 btn-azure py-2 rounded-xl text-xs font-bold">Apply / Consult</button>
            ${u.video ? `<button type="button" onclick="openVideoModal('${u.name.replace(/'/g, "\\'")}', '${u.video}')" class="px-3 py-2 rounded-xl bg-cobalt-950 text-white text-xs font-bold">▶ Video</button>` : ''}
          </div>
        </div>
      `).join('') : `<p class="col-span-full text-center text-sm text-slatecopy py-8">No universities matched your filter. Try selecting "All".</p>`;
    }

