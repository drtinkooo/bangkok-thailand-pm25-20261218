// Joins PM2.5 values from the GISTDA screenshots, 18 Dec 2026 08:00, to open boundaries
// and writes data/pm25-data.js for the web map. Run: node build.js
const fs = require('fs');

const provincePM = {
  'ชลบุรี': 79.4, 'นครปฐม': 69.4, 'สมุทรสงคราม': 68.7, 'ปทุมธานี': 67.4, 'ระยอง': 66.7,
  'กรุงเทพมหานคร': 65.9, 'สมุทรสาคร': 65.1, 'นนทบุรี': 64.4, 'ฉะเชิงเทรา': 63.3,
  'สมุทรปราการ': 63.0, 'ราชบุรี': 60.4, 'สุพรรณบุรี': 58.0, 'พระนครศรีอยุธยา': 57.1,
};

const districtPM = {
  'สายไหม': 75.8, 'คลองสามวา': 74.6, 'มีนบุรี': 73.1, 'ดอนเมือง': 73.0, 'คันนายาว': 72.8,
  'บางเขน': 72.1, 'ลาดกระบัง': 69.8, 'บึงกุ่ม': 69.7, 'หนองแขม': 69.7, 'ทวีวัฒนา': 69.6,
  'สะพานสูง': 68.3, 'หนองจอก': 67.9, 'หลักสี่': 67.6, 'บางแค': 67.2, 'ลาดพร้าว': 66.8,
  'บางบอน': 65.0, 'บางกะปิ': 64.3, 'ตลิ่งชัน': 63.7, 'จตุจักร': 63.2, 'ประเวศ': 62.3,
  'ภาษีเจริญ': 62.3, 'วังทองหลาง': 62.0, 'บางซื่อ': 61.0, 'บางขุนเทียน': 59.9, 'บางกอกน้อย': 59.9,
  'จอมทอง': 59.4, 'บางพลัด': 59.2, 'สวนหลวง': 58.6, 'ห้วยขวาง': 58.5, 'ดินแดง': 58.3,
  'บางกอกใหญ่': 58.3, 'พญาไท': 57.9, 'ดุสิต': 57.8, 'พระนคร': 57.2, 'ธนบุรี': 57.2,
  'ป้อมปราบศัตรูพ่าย': 56.0, 'ราชเทวี': 56.0, 'บางนา': 55.6, 'สัมพันธวงศ์': 55.6,
  'ทุ่งครุ': 55.6, 'พระโขนง': 55.5, 'ราษฎร์บูรณะ': 55.5, 'คลองสาน': 55.4, 'วัฒนา': 55.3,
  'ปทุมวัน': 55.0, 'บางคอแหลม': 54.8, 'บางรัก': 54.5, 'สาทร': 54.0, 'คลองเตย': 54.0, 'ยานนาวา': 53.6,
};

const round = (c) => (typeof c[0] === 'number' ? c.map((v) => +v.toFixed(4)) : c.map(round));
const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

const norm = (s) => String(s).replace(/^(จังหวัด|เขต)/, '').trim();

const provRaw = load('data/provinces_raw.geojson');
const used = new Set();
const provinces = {
  type: 'FeatureCollection',
  features: provRaw.features.map((f) => {
    const th = norm(f.properties.pro_th);
    const pm = provincePM[th];
    if (pm !== undefined) used.add(th);
    return {
      type: 'Feature',
      properties: { code: f.properties.pro_code, th, en: f.properties.pro_en, pm: pm ?? null },
      geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) },
    };
  }),
};
const missP = Object.keys(provincePM).filter((k) => !used.has(k));

const distRaw = load('data/districts_raw.geojson');
const usedD = new Set();
const districts = {
  type: 'FeatureCollection',
  features: distRaw.features
    .filter((f) => String(f.properties.pro_code) === '10')
    .map((f) => {
      const th = norm(f.properties.amp_th);
      const pm = districtPM[th];
      if (pm !== undefined) usedD.add(th);
      return {
        type: 'Feature',
        properties: { code: f.properties.amp_code, th, en: f.properties.amp_en, pm: pm ?? null },
        geometry: { type: f.geometry.type, coordinates: round(f.geometry.coordinates) },
      };
    }),
};
const missD = Object.keys(districtPM).filter((k) => !usedD.has(k));

if (missP.length || missD.length || used.size !== 13 || usedD.size !== 50 || districts.features.length !== 50) {
  throw new Error(`Boundary join failed: unmatched provinces ${missP}, districts ${missD}`);
}
console.log('provinces', provinces.features.length, 'with PM', used.size, 'unmatched', missP);
console.log('BKK districts', districts.features.length, 'with PM', usedD.size, 'unmatched', missD);
console.log('districts w/o PM', districts.features.filter((f) => f.properties.pm === null).map((f) => f.properties.th));

fs.writeFileSync(
  'data/pm25-data.js',
  `window.PM25_PROVINCES=${JSON.stringify(provinces)};\nwindow.PM25_BKK_DISTRICTS=${JSON.stringify(districts)};\n`
);
