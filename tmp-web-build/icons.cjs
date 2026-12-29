const symbols={
 flask:'<path d="M8 3h8m-6 0v6l-6.6 9.5A1.6 1.6 0 0 0 4.7 21h14.6a1.6 1.6 0 0 0 1.3-2.5L14 9V3M7 14h10"/>',
 play:'<path d="M6 4.8c0-1 1-1.5 1.8-1l12 7.2a1.2 1.2 0 0 1 0 2l-12 7.2c-.8.5-1.8 0-1.8-1Z" fill="currentColor" stroke="none"/>',
 video:'<rect x="2.25" y="4" width="19.5" height="16" rx="3.5"/><path d="m10 8.4 5.5 3.6-5.5 3.6Z" fill="currentColor" stroke-width="1"/>',
 step:'<path d="M19 5v14M5 5l10.5 7L5 19Z" />',
 list:'<path d="M9 5h12M9 12h12M9 19h12M3 5h.6M3 12h.6M3 19h.6"/>',
 search:'<circle cx="10.8" cy="10.8" r="7.3"/><path d="m16.3 16.3 5 5"/>',
 moon:'<path d="M20.9 14a9.1 9.1 0 0 1-11-11 9.1 9.1 0 1 0 11 11Z"/>',
 sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 sidebar:'<rect x="3" y="4" width="18" height="16" rx="2.3"/><path d="M9 4v16m7-11-3 3 3 3"/>',
 map:'<path d="m2.8 5.8 6-2.5 6.4 2.5 6-2.5v15.1l-6 2.3-6.4-2.5-6 2.5zm6-2.2V18m6.4-12.1v14.6"/>',
 grad:'<path d="M1.3 9 12 4l10.7 5L12 14zM5 11v5.4c3.3 3.5 10.7 3.5 14 0V11M22 10v6"/>',
 next:'<path d="M4 12h16m-6-6 6 6-6 6"/>', right:'<path d="m9 6 6 6-6 6"/>',
 up:'<path d="M12 20V4m-6 6 6-6 6 6"/>',
 ext:'<path d="M6 18 18 6M7.5 6H18v10.5"/>',
 close:'<path d="M5 5l14 14M5 19 19 5"/>',
 layers:'<path d="m2 7 10-5 10 5-10 5zM2.5 12l9.5 5 9.5-5m-19 5 9.5 5 9.5-5"/>',
 book:'<path d="M12 5Q7 2.6 2 4.5v15Q7 17.6 12 20q5-2.4 10-.5v-15Q17 2.6 12 5zM12 5v15"/>',
 image:'<rect x="3" y="3" width="18" height="18" rx="2.6"/><circle cx="8.3" cy="8.5" r="1.6"/><path d="m4 18 4.4-4 2.8 2.3 5.4-5.2 4.4 4.8"/>',
 status:'<rect x="4.7" y="2" width="14.6" height="20" rx="2.5"/><path d="M5 8h14m-7 10.8h.01M8 5h1.4M16 5h.01"/>',
 qs:'<rect x="3" y="3" width="7.4" height="7.4" rx="2"/><rect x="13.6" y="3" width="7.4" height="7.4" rx="2"/><rect x="3" y="13.6" width="7.4" height="7.4" rx="2"/><path d="M17.3 14v6.6M14 17.3h6.6"/>',
 recent:'<rect x="7" y="3" width="14" height="14.4" rx="2.5"/><path d="M3 7.4v11A2.6 2.6 0 0 0 5.6 21H17M10.5 7h6.7"/>',
 gesture:'<path d="M9.1 12V5.9a1.58 1.58 0 0 1 3.16 0v5.2-1.6a1.48 1.48 0 0 1 2.96 0v2-1.1a1.45 1.45 0 0 1 2.9 0v1.8a1.44 1.44 0 0 1 2.88 0v3c0 2.5-.6 4-2.25 6.3h-8.2l-5.2-6.2c-1.2-1.5.2-3.3 1.9-2.25l1.85 1.3zM5.3 8.1a5.5 5.5 0 0 1 8.85-5.2"/>',
 home:'<path d="m2 11 8.8-7.7a1.9 1.9 0 0 1 2.4 0L22 11m-17.6-2v10a2 2 0 0 0 2 2H10v-7h4v7h3.6a2 2 0 0 0 2-2V9"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 checked:'<circle cx="12" cy="12" r="9"/><path d="m8 12 2.6 2.6L16 9"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
 zoom:'<circle cx="10" cy="10" r="7"/><path d="m15.5 15.5 5.3 5.3M10 7v6m-3-3h6"/>',
 expand:'<path d="M9 4H4v5M4 4l6 6m5 10h5v-5m0 5-6-6"/>',
 fit:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
 text:'<path d="M2 19 8 4l6 15M4 14h8m4-3.8c3.8-1.9 5.4.2 5.4 2v6.6m0-5.2c-3.7-1.2-6.5.4-6.5 2.7 0 2.8 3.8 3.6 6.5.6"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>',
 copy:'<rect x="8.5" y="8.5" width="12" height="12.5" rx="2"/><path d="M16 5V4a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 4v10A1.5 1.5 0 0 0 5 15.5h.5"/>'
};
const icon=k=>`<svg class="ico ico-${k}" aria-hidden="true"><use href="#i-${k}"/></svg>`;
const defs=`<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>
${Object.entries(symbols).map(([k,v])=>`<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('\n')}
</defs></svg>`;
const logo=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 36" width="41" height="35" fill="#119669" aria-hidden="true"><path d="M1 31a21 21 0 0 1 42 0Z"/><path d="m8 4 5 9m23-9-5 9" stroke="#119669" stroke-linecap="round" stroke-width="2.4"/><circle cx="12.5" cy="22.7" r="2.1" fill="white"/><circle cx="31.5" cy="22.7" r="2.1" fill="white"/></svg>`;
module.exports={icon,defs,logo}
