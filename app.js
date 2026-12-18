(() => {
  const PROV = window.PM25_PROVINCES;
  const DIST = window.PM25_BKK_DISTRICTS;

  // Thai PM2.5 AQI classes (µg/m³)
  const AQI = [
    { max: 15, color: '#4fa3e8', th: 'ดีมาก', en: 'Very good' },
    { max: 25, color: '#6cc070', th: 'ดี', en: 'Good' },
    { max: 37.5, color: '#f7e34b', th: 'ปานกลาง', en: 'Moderate' },
    { max: 75, color: '#ffa726', th: 'เริ่มมีผลกระทบต่อสุขภาพ', en: 'Starting to affect health' },
    { max: Infinity, color: '#e5534b', th: 'มีผลกระทบต่อสุขภาพ', en: 'Affects health' },
  ];
  const aqiOf = (v) => AQI.find((c) => v <= c.max);

  const RAMP_MIN = 50, RAMP_MAX = 80;
  const STOPS = ['#ffe28a', '#fdb147', '#f07a2b', '#d94a1f', '#a82315'];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
  const rampColor = (v) => {
    const t = Math.min(1, Math.max(0, (v - RAMP_MIN) / (RAMP_MAX - RAMP_MIN))) * (STOPS.length - 1);
    const i = Math.min(STOPS.length - 2, Math.floor(t));
    const a = hex(STOPS[i]), b = hex(STOPS[i + 1]), f = t - i;
    return `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * f)).join(',')})`;
  };

  let level = 'province';
  let mode = 'aqi';

  const colorOf = (v) => (v == null ? '#cfd8dc' : mode === 'ramp' ? rampColor(v) : aqiOf(v).color);

  const map = L.map('map', { zoomControl: true, minZoom: 5 }).setView([13.2, 100.9], 6);
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors',
    maxZoom: 18,
  }).addTo(map);
  map.createPane('labels').style.zIndex = 650;
  map.getPane('labels').style.pointerEvents = 'none';

  const popup = (p, kind) => {
    const body = p.pm == null
      ? '<div class="muted">No value in the supplied data<br>ไม่มีข้อมูลค่าฝุ่นในภาพที่ให้มา</div>'
      : `<div class="big">${p.pm.toFixed(1)} <small>µg/m³</small></div><span class="cls" style="background:${aqiOf(p.pm).color}">${aqiOf(p.pm).en} · ${aqiOf(p.pm).th}</span>`;
    return `<div class="pop"><h3>${kind === 'district' ? 'เขต' : ''}${p.th}</h3><div class="en">${p.en}</div>${body}</div>`;
  };

  const rankIdx = (fc) => {
    const sorted = fc.features.filter((f) => f.properties.pm != null)
      .sort((a, b) => b.properties.pm - a.properties.pm || a.properties.th.localeCompare(b.properties.th, 'th'));
    const m = new Map();
    sorted.forEach((f, i) => m.set(f.properties.code, i + 1));
    return { sorted, m };
  };
  const pr = rankIdx(PROV), dr = rankIdx(DIST);

  const nodataFill = '#78909c';
  const styleOf = (f, kind) => (f.properties.pm == null
    ? { color: '#546e7a', weight: 0.8, fillColor: nodataFill, fillOpacity: 0.3 }
    : { color: '#fff', weight: 1, fillColor: colorOf(f.properties.pm), fillOpacity: 0.8 });

  const makeLayer = (fc, kind) => {
    const layer = L.geoJSON(fc, {
      style: (f) => styleOf(f, kind),
      onEachFeature: (f, l) => {
        const p = f.properties;
        l.bindPopup(() => popup(p, kind));
        l.on({
          mouseover: () => { l.setStyle({ weight: 2.5, color: '#37474f' }); l.bringToFront(); hl(p.code, true); },
          mouseout: () => { layer.resetStyle(l); hl(p.code, false); },
        });
        l.feature.__layer = l;
      },
    });
    return layer;
  };
  const provLayer = makeLayer(PROV, 'province');
  const distLayer = makeLayer(DIST, 'district');
  const outline = L.geoJSON(PROV, { interactive: false, style: { color: '#78909c', weight: 0.8, fill: false } });

  // labels: rank badges when zoomed out, name + value when zoomed in
  const labelGroup = L.layerGroup();
  const addLabels = () => {
    labelGroup.clearLayers();
    const rows = level === 'province' ? pr.sorted : dr.sorted;
    const badge = level === 'province' && map.getZoom() < 8;
    const compact = level === 'district' && map.getZoom() < 12;
    rows.forEach((f) => {
      const p = f.properties;
      const c = f.__layer.getBounds().getCenter();
      const rank = (level === 'province' ? pr : dr).m.get(p.code);
      const top = level === 'province' && rank <= 5;
      const cls = level === 'district' ? 'dlbl' : badge ? 'rk' + (top ? ' top' : '') : 'lbl' + (top ? ' top' : '');
      const html = level === 'district' ? (compact ? `${p.pm.toFixed(1)}` : `${p.th}<br>${p.pm.toFixed(1)}`) : badge ? `${rank}` : `${p.th} ${p.pm.toFixed(1)}`;
      L.tooltip({ permanent: true, direction: 'center', className: cls, pane: 'labels', opacity: 1 }).setContent(html).setLatLng(c).addTo(labelGroup);
    });
  };

  // legend
  const legend = document.getElementById('legend');
  const renderLegend = () => {
    if (mode === 'ramp') {
      const g = `linear-gradient(to right, ${STOPS.join(',')})`;
      legend.innerHTML = `<div><b>PM2.5 (µg/m³)</b> · relative intensity; colours are not AQI classes</div>
        <div class="bar" style="background:${g};margin-top:6px"></div>
        <div class="ticks"><span>≤${RAMP_MIN}</span><span>57.5</span><span>65</span><span>72.5</span><span>≥${RAMP_MAX}</span></div>
        <div class="nodata"><span class="sw" style="display:inline-block;width:22px;height:10px;background:#cfd8dc;border:1px solid #b0bec5"></span> no value provided</div>`;
    } else {
      const lo = [0, ...AQI.slice(0, -1).map((c) => c.max)];
      legend.innerHTML = '<div><b>App colour classes · PM2.5 (µg/m³)</b></div>' + AQI.map((c, i) =>
        `<div class="row"><span class="sw" style="background:${c.color}"></span><span>${i === 4 ? '&gt;' + lo[4] : (i ? lo[i] + '–' : '0–') + c.max} · ${c.en} / ${c.th}</span></div>`).join('') +
        '<div class="nodata"><span class="sw" style="display:inline-block;width:22px;height:10px;background:#cfd8dc;border:1px solid #b0bec5"></span> no value provided</div>';
    }
  };

  // ranking list
  const list = document.getElementById('rankList');
  const renderRank = () => {
    const rows = level === 'province' ? pr.sorted : dr.sorted;
    const idx = level === 'province' ? pr : dr;
    document.getElementById('rankTitle').textContent = level === 'province'
      ? 'Top 13 provinces / อันดับจังหวัด (สูงสุด)'
      : 'Bangkok districts / อันดับเขต กทม.';
    list.innerHTML = rows.map((f) => {
      const p = f.properties;
      return `<li data-code="${p.code}"><span class="n">${idx.m.get(p.code)}</span><span class="name">${p.th}<i>${p.en}</i></span><span class="v" style="background:${colorOf(p.pm)}">${p.pm.toFixed(1)}</span></li>`;
    }).join('');
  };
  list.addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if (!li) return;
    const layer = level === 'province' ? provLayer : distLayer;
    const f = layer.getLayers().find((l) => String(l.feature.properties.code) === li.dataset.code);
    if (!f) return;
    map.fitBounds(f.getBounds(), { maxZoom: level === 'province' ? 9 : 12, padding: [40, 40] });
    f.openPopup(f.getBounds().getCenter());
    document.getElementById('panel').classList.remove('open');
  });
  const hl = (code, on) => {
    const li = list.querySelector(`li[data-code="${code}"]`);
    if (li) li.classList.toggle('hl', on);
  };

  const restyle = () => { provLayer.setStyle((f) => styleOf(f, 'province')); distLayer.setStyle((f) => styleOf(f, 'district')); };

  const maxEl = document.getElementById('maxVal'), maxLbl = document.getElementById('maxLbl');
  const render = (fit) => {
    [provLayer, distLayer, outline, labelGroup].forEach((l) => map.removeLayer(l));
    if (level === 'province') {
      provLayer.addTo(map);
      const t = pr.sorted[0].properties;
      maxEl.textContent = t.pm.toFixed(1); maxLbl.innerHTML = `highest: ${t.en}<br>สูงสุด: ${t.th}`;
      if (fit) map.fitBounds(provLayer.getBounds(), { padding: [10, 10] });
    } else {
      outline.addTo(map); distLayer.addTo(map);
      const t = dr.sorted[0].properties;
      maxEl.textContent = t.pm.toFixed(1); maxLbl.innerHTML = `highest: ${t.en}<br>สูงสุด: เขต${t.th}`;
      if (fit) map.fitBounds(distLayer.getBounds(), { padding: [20, 20] });
    }
    restyle(); addLabels(); labelGroup.addTo(map); renderLegend(); renderRank(); syncLabels();
  };

  const wire = (id, attr, set) => document.getElementById(id).addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    e.currentTarget.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    set(b.dataset[attr]);
  });
  wire('levelSeg', 'level', (v) => { level = v; render(true); });
  wire('modeSeg', 'mode', (v) => { mode = v; render(false); });

  document.getElementById('toggle').addEventListener('click', () => document.getElementById('panel').classList.toggle('open'));

  // hide labels when zoomed out too far to stay readable
  const syncLabels = () => {
    const show = level === 'province' ? map.getZoom() >= 6 : map.getZoom() >= 10;
    const pane = map.getPane('labels');
    pane.style.display = show ? '' : 'none';
  };
  map.on('zoomend', () => { addLabels(); syncLabels(); });

  L.control.scale({ imperial: false }).addTo(map);
  if (location.hash === '#district') {
    level = 'district';
    document.querySelectorAll('#levelSeg button').forEach((b) => b.classList.toggle('on', b.dataset.level === 'district'));
  }
  render(true);
  syncLabels();
})();

