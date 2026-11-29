// Kundali calculation engine — shared with Kundali Studio. Pure JS, no dependencies.
// Planet positions: Schlyter orbital elements + perturbation terms (≈1–2′ accuracy, 1800–2100); Moon: Meeus ch. 47.
// Sidereal zodiac: Lahiri (Chitrapaksha) ayanamsa, Swiss Ephemeris definition (t0 = JD 2435553.5).
(function (root) {
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const rev = x => ((x % 360) + 360) % 360;
  const sin = x => Math.sin(x * RAD), cos = x => Math.cos(x * RAD);
  const atan2d = (y, x) => rev(Math.atan2(y, x) * DEG);
  const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const NAKSHATRAS = ['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Purva Phalguni','Uttara Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanishta','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
  const DASHA_ORDER = ['Ketu','Venus','Sun','Moon','Mars','Rahu','Jupiter','Saturn','Mercury'];
  const DASHA_YEARS = { Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17 };
  const SIGN_LORD = ['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
  const EXALT = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
  const OWN = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10] };

  function julianDay(y, m, d, hourUT) {
    if (m <= 2) { y -= 1; m += 12; }
    const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5 + hourUT / 24;
  }
  function deltaTdays(jd) {
    const y = 2000 + (jd - 2451545) / 365.25, t = y - 2000;
    let s;
    if (y < 1900) s = -2.79 + 1.494119 * (y - 1900) - 0.0598939 * (y - 1900) ** 2;
    else if (y < 1950) s = 21 + 0.5 * (y - 1920);
    else if (y < 1986) { const u = y - 1975; s = 45.45 + 1.067 * u - u * u / 260 - u ** 3 / 718; }
    else if (y < 2005) s = 63.86 + 0.3345 * t - 0.060374 * t * t;
    else if (y < 2050) s = 62.92 + 0.32217 * t + 0.005589 * t * t;
    else s = 93 + 0.5 * (y - 2050);
    if (y >= 1900 && y < 1920) s = -2.79 + 1.494119 * (y - 1900) - 0.0598939 * (y - 1900) ** 2;
    return Math.max(s, -5) / 86400;
  }
  function elements(name, d) {
    switch (name) {
      case 'Sun': return { N: 0, i: 0, w: 282.9404 + 4.70935e-5 * d, a: 1, e: 0.016709 - 1.151e-9 * d, M: 356.0470 + 0.9856002585 * d };
      case 'Mercury': return { N: 48.3313 + 3.24587e-5 * d, i: 7.0047 + 5.0e-8 * d, w: 29.1241 + 1.01444e-5 * d, a: 0.387098, e: 0.205635 + 5.59e-10 * d, M: 168.6562 + 4.0923344368 * d };
      case 'Venus': return { N: 76.6799 + 2.4659e-5 * d, i: 3.3946 + 2.75e-8 * d, w: 54.891 + 1.38374e-5 * d, a: 0.72333, e: 0.006773 - 1.302e-9 * d, M: 48.0052 + 1.6021302244 * d };
      case 'Mars': return { N: 49.5574 + 2.11081e-5 * d, i: 1.8497 - 1.78e-8 * d, w: 286.5016 + 2.92961e-5 * d, a: 1.523688, e: 0.093405 + 2.516e-9 * d, M: 18.6021 + 0.5240207766 * d };
      case 'Jupiter': return { N: 100.4542 + 2.76854e-5 * d, i: 1.303 - 1.557e-7 * d, w: 273.8777 + 1.64505e-5 * d, a: 5.20256, e: 0.048498 + 4.469e-9 * d, M: 19.895 + 0.0830853001 * d };
      case 'Saturn': return { N: 113.6634 + 2.3898e-5 * d, i: 2.4886 - 1.081e-7 * d, w: 339.3939 + 2.97661e-5 * d, a: 9.55475, e: 0.055546 - 9.499e-9 * d, M: 316.967 + 0.0334442282 * d };
    }
  }
  function kepler(M, e) {
    M = rev(M) * RAD; let E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
    for (let k = 0; k < 30; k++) { const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-12) break; }
    return E;
  }
  function orbitXYZ(el) {
    const E = kepler(el.M, el.e);
    const xv = el.a * (Math.cos(E) - el.e), yv = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
    const v = Math.atan2(yv, xv) * DEG, r = Math.hypot(xv, yv), u = v + el.w;
    return { x: r * (cos(el.N) * cos(u) - sin(el.N) * sin(u) * cos(el.i)),
             y: r * (sin(el.N) * cos(u) + cos(el.N) * sin(u) * cos(el.i)),
             z: r * sin(u) * sin(el.i), r, v };
  }
  function sunPos(d) {
    const el = elements('Sun', d), E = kepler(el.M, el.e);
    const xv = Math.cos(E) - el.e, yv = Math.sqrt(1 - el.e * el.e) * Math.sin(E);
    const v = Math.atan2(yv, xv) * DEG, r = Math.hypot(xv, yv), lon = rev(v + el.w);
    return { lon, r, x: r * cos(lon), y: r * sin(lon) };
  }
  const ML = [[0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],[0,1,0,0,-185116],[0,0,0,2,-114332],[2,0,-2,0,58793],[2,-1,-1,0,57066],[2,0,1,0,53322],[2,-1,0,0,45758],[0,1,-1,0,-40923],[1,0,0,0,-34720],[0,1,1,0,-30383],[2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],[4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888],[2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036],[2,0,2,0,3994],[4,0,0,0,3861],[2,0,-3,0,3665],[0,1,-2,0,-2689],[2,0,-1,2,-2602],[2,-1,-2,0,2390],[1,0,1,0,-2348],[2,-2,0,0,2236],[0,1,2,0,-2120],[0,2,0,0,-2069],[2,-2,-1,0,2048],[2,0,1,-2,-1773],[2,0,0,2,-1595],[4,-1,-1,0,1215],[0,0,2,2,-1110],[3,0,-1,0,-892],[2,1,1,0,-810],[4,-1,-2,0,759],[0,2,-1,0,-713],[2,2,-1,0,-700],[2,1,-2,0,691],[2,-1,0,-2,596],[4,0,1,0,549],[0,0,4,0,537],[4,-1,0,0,520],[1,0,-2,0,-487],[2,1,0,-2,-399],[0,0,2,-2,-381],[1,1,1,0,351],[3,0,-2,0,-340],[4,0,-3,0,330],[2,-1,2,0,327],[0,2,1,0,-323],[1,1,-1,0,299],[2,0,3,0,294]];
  function moonLon(d) {
    const T = (d - 1.5) / 36525, T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000;
    const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000;
    const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000;
    const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000;
    const F = 93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000;
    const E = 1 - 0.002516 * T - 0.0000074 * T2;
    let s = 0;
    for (const [a, b, c, f, l] of ML) s += l * (b === 0 ? 1 : Math.abs(b) === 1 ? E : E * E) * sin(a * D + b * M + c * Mp + f * F);
    s += 3958 * sin(119.75 + 131.849 * T) + 1962 * sin(Lp - F) + 318 * sin(53.09 + 479264.29 * T);
    return rev(Lp + s / 1e6);
  }
  function planetLon(name, d) {
    const el = elements(name, d), p = orbitXYZ(el);
    let lon = atan2d(p.y, p.x), lat = Math.atan2(p.z, Math.hypot(p.x, p.y)) * DEG, r = p.r;
    const Mj = elements('Jupiter', d).M, Msat = elements('Saturn', d).M;
    if (name === 'Jupiter') lon += -0.332 * sin(2 * Mj - 5 * Msat - 67.6) - 0.056 * sin(2 * Mj - 2 * Msat + 21) + 0.042 * sin(3 * Mj - 5 * Msat + 21)
      - 0.036 * sin(Mj - 2 * Msat) + 0.022 * cos(Mj - Msat) + 0.023 * sin(2 * Mj - 3 * Msat + 52) - 0.016 * sin(Mj - 5 * Msat - 69);
    if (name === 'Saturn') {
      lon += 0.812 * sin(2 * Mj - 5 * Msat - 67.6) - 0.229 * cos(2 * Mj - 4 * Msat - 2) + 0.119 * sin(Mj - 2 * Msat - 3) + 0.046 * sin(2 * Mj - 6 * Msat - 69) + 0.014 * sin(Mj - 3 * Msat + 32);
      lat += -0.02 * cos(2 * Mj - 4 * Msat - 2) + 0.018 * sin(2 * Mj - 6 * Msat - 49);
    }
    const xh = r * cos(lon) * cos(lat), yh = r * sin(lon) * cos(lat);
    const s = sunPos(d);
    return atan2d(yh + s.y, xh + s.x);
  }
  function meanNode(T) { return rev(125.04452 - 1934.136261 * T + 0.0020708 * T * T); }
  function precession(T) { return (5028.796195 * T + 1.1054348 * T * T) / 3600; }
  function lahiri(jdTT) {
    const T = (jdTT - 2451545) / 36525, T0 = (2435553.5 - 2451545) / 36525;
    return 23.245524743 + precession(T) - precession(T0);
  }
  function obliquity(T) { return 23.439291111 - (46.815 * T + 0.00059 * T * T - 0.001813 * T ** 3) / 3600; }
  function gmst(jdUT) { const T = (jdUT - 2451545) / 36525; return rev(280.46061837 + 360.98564736629 * (jdUT - 2451545) + 0.000387933 * T * T - T ** 3 / 38710000); }
  function ascendant(jdUT, lat, lon, eps) {
    const ramc = rev(gmst(jdUT) + lon);
    return atan2d(cos(ramc), -(sin(ramc) * cos(eps) + Math.tan(lat * RAD) * sin(eps)));
  }
  function tropical(jdUT) {
    const jdTT = jdUT + deltaTdays(jdUT), d = jdTT - 2451543.5, T = (jdTT - 2451545) / 36525;
    const out = { Sun: rev(sunPos(d).lon - 0.005691), Moon: moonLon(d) };
    for (const p of ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']) out[p] = planetLon(p, d);
    out.Rahu = meanNode(T); out.Ketu = rev(out.Rahu + 180);
    return { lons: out, jdTT, T };
  }
  const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  function nakshatraOf(lon) {
    const span = 360 / 27, idx = Math.floor(lon / span), within = lon - idx * span;
    return { index: idx, name: NAKSHATRAS[idx], pada: Math.floor(within / (span / 4)) + 1, lord: DASHA_ORDER[idx % 9], fraction: within / span };
  }
  function dignity(p, sign) {
    if (EXALT[p] === undefined) return '';
    if (EXALT[p] === sign) return 'Exalted';
    if ((EXALT[p] + 6) % 12 === sign) return 'Debilitated';
    if (OWN[p].includes(sign)) return 'Own sign';
    return '';
  }
  const YEAR_DAYS = 365.25;
  function vimshottari(moonSid, birthJD) {
    const nk = nakshatraOf(moonSid), startLordIdx = DASHA_ORDER.indexOf(nk.lord);
    let start = birthJD - nk.fraction * DASHA_YEARS[nk.lord] * YEAR_DAYS;
    const mahas = [];
    for (let k = 0; k < 9; k++) {
      const lord = DASHA_ORDER[(startLordIdx + k) % 9], len = DASHA_YEARS[lord] * YEAR_DAYS;
      const maha = { lord, start, end: start + len, sub: [] };
      let s = start;
      for (let j = 0; j < 9; j++) {
        const sl = DASHA_ORDER[(DASHA_ORDER.indexOf(lord) + j) % 9], sLen = len * DASHA_YEARS[sl] / 120;
        maha.sub.push({ lord: sl, start: s, end: s + sLen }); s += sLen;
      }
      mahas.push(maha); start += len;
    }
    return { balanceYears: (1 - nk.fraction) * DASHA_YEARS[nk.lord], mahas };
  }
  // input: {year, month, day, hour, minute, tzOffsetHours, lat, lon}
  function computeChart(inp) {
    const hourUT = inp.hour + inp.minute / 60 - inp.tzOffsetHours;
    const jdUT = julianDay(inp.year, inp.month, inp.day, hourUT);
    const now = tropical(jdUT), before = tropical(jdUT - 0.5), after = tropical(jdUT + 0.5);
    const ayan = lahiri(now.jdTT), eps = obliquity(now.T);
    const ascSid = rev(ascendant(jdUT, inp.lat, inp.lon, eps) - ayan), lagnaSign = Math.floor(ascSid / 30);
    const planets = PLANETS.map(p => {
      const sid = rev(now.lons[p] - ayan), sign = Math.floor(sid / 30);
      const speed = rev(after.lons[p] - before.lons[p] + 180) - 180;
      return { name: p, lon: sid, sign, degInSign: sid - sign * 30, house: ((sign - lagnaSign + 12) % 12) + 1,
               nakshatra: nakshatraOf(sid), retro: (p === 'Rahu' || p === 'Ketu') ? true : speed < 0, dignity: dignity(p, sign), signLord: SIGN_LORD[sign] };
    });
    return { input: inp, jdUT, ayanamsa: ayan, lagna: { lon: ascSid, sign: lagnaSign, degInSign: ascSid - lagnaSign * 30 },
      planets, byName: Object.fromEntries(planets.map(p => [p.name, p])), dasha: vimshottari(planets[1].lon, jdUT) };
  }
  root.Kundali = { computeChart, tropical, lahiri, julianDay, nakshatraOf, SIGNS, NAKSHATRAS, PLANETS, SIGN_LORD };
})(this);

// Places (shared list from Kundali Studio). cc|zone code (blank = country default)|place|state|lat|lon
const COUNTRIES = {IN:['India','Asia/Kolkata'],US:['United States','America/New_York'],CA:['Canada','America/Toronto'],GB:['United Kingdom','Europe/London'],AU:['Australia','Australia/Sydney'],NZ:['New Zealand','Pacific/Auckland'],PK:['Pakistan','Asia/Karachi'],NP:['Nepal','Asia/Kathmandu'],BD:['Bangladesh','Asia/Dhaka'],LK:['Sri Lanka','Asia/Colombo'],AE:['United Arab Emirates','Asia/Dubai'],QA:['Qatar','Asia/Qatar'],SA:['Saudi Arabia','Asia/Riyadh'],KW:['Kuwait','Asia/Kuwait'],OM:['Oman','Asia/Muscat'],SG:['Singapore','Asia/Singapore'],MY:['Malaysia','Asia/Kuala_Lumpur'],KE:['Kenya','Africa/Nairobi'],ZA:['South Africa','Africa/Johannesburg'],DE:['Germany','Europe/Berlin'],FR:['France','Europe/Paris'],IT:['Italy','Europe/Rome'],NL:['Netherlands','Europe/Amsterdam']};
const ZA_ = {E:'America/New_York',C:'America/Chicago',M:'America/Denver',P:'America/Los_Angeles',A:'America/Phoenix',D:'America/Detroit',W:'America/Winnipeg',Y:'America/Edmonton',V:'America/Vancouver',AM:'Australia/Melbourne',AB:'Australia/Brisbane',AP:'Australia/Perth',AA:'Australia/Adelaide'};
const PLACE_DATA = `IN||Delhi|Delhi|28.61|77.21
IN||New Delhi|Delhi|28.61|77.21
IN||Mumbai|Maharashtra|19.08|72.88
IN||Kolkata|West Bengal|22.57|88.36
IN||Chennai|Tamil Nadu|13.08|80.27
IN||Bengaluru|Karnataka|12.97|77.59
IN||Hyderabad|Telangana|17.39|78.49
IN||Ahmedabad|Gujarat|23.02|72.57
IN||Pune|Maharashtra|18.52|73.86
IN||Surat|Gujarat|21.17|72.83
IN||Jaipur|Rajasthan|26.91|75.79
IN||Lucknow|Uttar Pradesh|26.85|80.95
IN||Kanpur|Uttar Pradesh|26.45|80.33
IN||Nagpur|Maharashtra|21.15|79.09
IN||Indore|Madhya Pradesh|22.72|75.86
IN||Bhopal|Madhya Pradesh|23.26|77.41
IN||Patna|Bihar|25.59|85.14
IN||Vadodara|Gujarat|22.31|73.18
IN||Ludhiana|Punjab|30.90|75.86
IN||Amritsar|Punjab|31.63|74.87
IN||Jalandhar|Punjab|31.33|75.58
IN||Patiala|Punjab|30.34|76.39
IN||Bathinda|Punjab|30.21|74.95
IN||Mohali|Punjab|30.70|76.72
IN||Hoshiarpur|Punjab|31.53|75.91
IN||Pathankot|Punjab|32.27|75.65
IN||Moga|Punjab|30.82|75.17
IN||Firozpur|Punjab|30.93|74.61
IN||Kapurthala|Punjab|31.38|75.38
IN||Phagwara|Punjab|31.22|75.77
IN||Gurdaspur|Punjab|32.04|75.40
IN||Batala|Punjab|31.82|75.20
IN||Sangrur|Punjab|30.25|75.84
IN||Barnala|Punjab|30.38|75.55
IN||Faridkot|Punjab|30.67|74.76
IN||Sri Muktsar Sahib|Punjab|30.47|74.52
IN||Fazilka|Punjab|30.40|74.03
IN||Rupnagar (Ropar)|Punjab|30.97|76.53
IN||Anandpur Sahib|Punjab|31.24|76.50
IN||Nawanshahr|Punjab|31.12|76.12
IN||Tarn Taran|Punjab|31.45|74.93
IN||Mansa|Punjab|29.99|75.40
IN||Khanna|Punjab|30.70|76.22
IN||Rajpura|Punjab|30.48|76.59
IN||Fatehgarh Sahib|Punjab|30.65|76.39
IN||Malerkotla|Punjab|30.53|75.88
IN||Chandigarh|Chandigarh|30.73|76.78
IN||Panchkula|Haryana|30.69|76.86
IN||Ambala|Haryana|30.38|76.78
IN||Karnal|Haryana|29.69|76.99
IN||Kurukshetra|Haryana|29.97|76.88
IN||Panipat|Haryana|29.39|76.97
IN||Sonipat|Haryana|28.99|77.02
IN||Rohtak|Haryana|28.90|76.61
IN||Hisar|Haryana|29.15|75.72
IN||Sirsa|Haryana|29.53|75.03
IN||Gurugram|Haryana|28.46|77.03
IN||Faridabad|Haryana|28.41|77.32
IN||Yamunanagar|Haryana|30.13|77.27
IN||Noida|Uttar Pradesh|28.54|77.39
IN||Ghaziabad|Uttar Pradesh|28.67|77.45
IN||Meerut|Uttar Pradesh|28.98|77.71
IN||Agra|Uttar Pradesh|27.18|78.01
IN||Mathura|Uttar Pradesh|27.49|77.67
IN||Vrindavan|Uttar Pradesh|27.58|77.70
IN||Aligarh|Uttar Pradesh|27.88|78.08
IN||Bareilly|Uttar Pradesh|28.37|79.43
IN||Moradabad|Uttar Pradesh|28.84|78.77
IN||Saharanpur|Uttar Pradesh|29.96|77.55
IN||Prayagraj (Allahabad)|Uttar Pradesh|25.44|81.85
IN||Varanasi|Uttar Pradesh|25.32|82.97
IN||Gorakhpur|Uttar Pradesh|26.76|83.37
IN||Ayodhya|Uttar Pradesh|26.80|82.20
IN||Jhansi|Uttar Pradesh|25.45|78.57
IN||Dehradun|Uttarakhand|30.32|78.03
IN||Haridwar|Uttarakhand|29.95|78.16
IN||Rishikesh|Uttarakhand|30.09|78.27
IN||Nainital|Uttarakhand|29.38|79.46
IN||Shimla|Himachal Pradesh|31.10|77.17
IN||Dharamshala|Himachal Pradesh|32.22|76.32
IN||Mandi|Himachal Pradesh|31.71|76.93
IN||Solan|Himachal Pradesh|30.90|77.10
IN||Una|Himachal Pradesh|31.47|76.27
IN||Jammu|Jammu and Kashmir|32.73|74.86
IN||Srinagar|Jammu and Kashmir|34.08|74.80
IN||Leh|Ladakh|34.15|77.58
IN||Jodhpur|Rajasthan|26.24|73.02
IN||Udaipur|Rajasthan|24.59|73.71
IN||Kota|Rajasthan|25.21|75.86
IN||Ajmer|Rajasthan|26.45|74.64
IN||Bikaner|Rajasthan|28.02|73.31
IN||Sri Ganganagar|Rajasthan|29.90|73.88
IN||Alwar|Rajasthan|27.55|76.60
IN||Gwalior|Madhya Pradesh|26.22|78.18
IN||Jabalpur|Madhya Pradesh|23.18|79.99
IN||Ujjain|Madhya Pradesh|23.18|75.78
IN||Raipur|Chhattisgarh|21.25|81.63
IN||Bilaspur|Chhattisgarh|22.08|82.15
IN||Ranchi|Jharkhand|23.34|85.31
IN||Jamshedpur|Jharkhand|22.80|86.20
IN||Dhanbad|Jharkhand|23.80|86.43
IN||Gaya|Bihar|24.79|85.00
IN||Bhagalpur|Bihar|25.24|86.97
IN||Muzaffarpur|Bihar|26.12|85.39
IN||Bhubaneswar|Odisha|20.30|85.82
IN||Cuttack|Odisha|20.46|85.88
IN||Puri|Odisha|19.81|85.83
IN||Guwahati|Assam|26.14|91.74
IN||Shillong|Meghalaya|25.58|91.89
IN||Imphal|Manipur|24.82|93.94
IN||Agartala|Tripura|23.83|91.29
IN||Gangtok|Sikkim|27.33|88.61
IN||Siliguri|West Bengal|26.73|88.40
IN||Darjeeling|West Bengal|27.04|88.26
IN||Durgapur|West Bengal|23.52|87.31
IN||Howrah|West Bengal|22.59|88.26
IN||Nashik|Maharashtra|20.00|73.79
IN||Aurangabad|Maharashtra|19.88|75.34
IN||Thane|Maharashtra|19.22|72.98
IN||Kolhapur|Maharashtra|16.70|74.24
IN||Solapur|Maharashtra|17.66|75.91
IN||Amravati|Maharashtra|20.93|77.75
IN||Nanded|Maharashtra|19.15|77.31
IN||Rajkot|Gujarat|22.30|70.80
IN||Bhavnagar|Gujarat|21.76|72.15
IN||Jamnagar|Gujarat|22.47|70.06
IN||Dwarka|Gujarat|22.24|68.97
IN||Gandhinagar|Gujarat|23.22|72.65
IN||Panaji|Goa|15.49|73.83
IN||Margao|Goa|15.27|73.96
IN||Mysuru|Karnataka|12.30|76.64
IN||Mangaluru|Karnataka|12.91|74.86
IN||Hubballi|Karnataka|15.36|75.12
IN||Belagavi|Karnataka|15.85|74.50
IN||Udupi|Karnataka|13.34|74.75
IN||Kochi|Kerala|9.93|76.27
IN||Thiruvananthapuram|Kerala|8.52|76.94
IN||Kozhikode|Kerala|11.26|75.78
IN||Thrissur|Kerala|10.53|76.21
IN||Coimbatore|Tamil Nadu|11.02|76.96
IN||Madurai|Tamil Nadu|9.93|78.12
IN||Tiruchirappalli|Tamil Nadu|10.80|78.69
IN||Salem|Tamil Nadu|11.66|78.15
IN||Tirunelveli|Tamil Nadu|8.71|77.76
IN||Kanchipuram|Tamil Nadu|12.83|79.70
IN||Thanjavur|Tamil Nadu|10.79|79.14
IN||Rameswaram|Tamil Nadu|9.29|79.31
IN||Puducherry|Puducherry|11.94|79.81
IN||Visakhapatnam|Andhra Pradesh|17.69|83.22
IN||Vijayawada|Andhra Pradesh|16.51|80.65
IN||Guntur|Andhra Pradesh|16.31|80.44
IN||Tirupati|Andhra Pradesh|13.63|79.42
IN||Nellore|Andhra Pradesh|14.44|79.99
IN||Warangal|Telangana|17.97|79.59
IN||Port Blair|Andaman and Nicobar|11.62|92.73
US|E|New York City|New York|40.71|-74.01
US|E|Edison|New Jersey|40.52|-74.41
US|E|Jersey City|New Jersey|40.73|-74.08
US|E|Princeton|New Jersey|40.36|-74.67
US|E|Philadelphia|Pennsylvania|39.95|-75.17
US|E|Boston|Massachusetts|42.36|-71.06
US|E|Washington|District of Columbia|38.91|-77.04
US|E|Atlanta|Georgia|33.75|-84.39
US|E|Miami|Florida|25.76|-80.19
US|D|Detroit|Michigan|42.33|-83.05
US|C|Chicago|Illinois|41.88|-87.63
US|C|Houston|Texas|29.76|-95.37
US|C|Dallas|Texas|32.78|-96.80
US|M|Denver|Colorado|39.74|-104.99
US|A|Phoenix|Arizona|33.45|-112.07
US|P|Los Angeles|California|34.05|-118.24
US|P|San Francisco|California|37.77|-122.42
US|P|San Jose|California|37.34|-121.89
US|P|Fremont|California|37.55|-121.99
US|P|Sacramento|California|38.58|-121.49
US|P|Yuba City|California|39.14|-121.62
US|P|Seattle|Washington|47.61|-122.33
CA||Toronto|Ontario|43.65|-79.38
CA||Brampton|Ontario|43.73|-79.76
CA||Mississauga|Ontario|43.59|-79.64
CA||Ottawa|Ontario|45.42|-75.70
CA||Montreal|Quebec|45.50|-73.57
CA|W|Winnipeg|Manitoba|49.90|-97.14
CA|Y|Calgary|Alberta|51.05|-114.07
CA|Y|Edmonton|Alberta|53.55|-113.49
CA|V|Vancouver|British Columbia|49.28|-123.12
CA|V|Surrey|British Columbia|49.19|-122.85
GB||London|England|51.51|-0.13
GB||Southall|England|51.51|-0.38
GB||Birmingham|England|52.49|-1.89
GB||Wolverhampton|England|52.59|-2.13
GB||Leicester|England|52.64|-1.13
GB||Manchester|England|53.48|-2.24
GB||Glasgow|Scotland|55.86|-4.25
AU||Sydney|New South Wales|-33.87|151.21
AU|AM|Melbourne|Victoria|-37.81|144.96
AU|AB|Brisbane|Queensland|-27.47|153.03
AU|AP|Perth|Western Australia|-31.95|115.86
AU|AA|Adelaide|South Australia|-34.93|138.60
NZ||Auckland||-36.85|174.76
PK||Lahore|Punjab|31.52|74.36
PK||Nankana Sahib|Punjab|31.45|73.71
PK||Rawalpindi|Punjab|33.60|73.04
PK||Karachi|Sindh|24.86|67.01
NP||Kathmandu||27.72|85.32
BD||Dhaka||23.81|90.41
LK||Colombo||6.93|79.86
AE||Dubai||25.20|55.27
AE||Abu Dhabi||24.45|54.38
QA||Doha||25.29|51.53
SA||Riyadh||24.71|46.68
KW||Kuwait City||29.38|47.99
OM||Muscat||23.59|58.41
SG||Singapore||1.35|103.82
MY||Kuala Lumpur||3.14|101.69
KE||Nairobi||-1.29|36.82
ZA||Durban||-29.86|31.03
DE||Frankfurt||50.11|8.68
FR||Paris||48.86|2.35
IT||Rome||41.90|12.50
NL||Amsterdam||52.37|4.90`;
const PLACES = PLACE_DATA.split('\n').map(l => { const [cc, z, name, admin, lat, lon] = l.split('|'); return { cc, name, admin, lat: +lat, lon: +lon, zone: z ? ZA_[z] : COUNTRIES[cc][1] }; });
const placeLabel = p => [p.name, p.admin].filter(Boolean).join(', ');
// Wall-clock time in a named zone -> UTC offset (handles daylight saving and India's 1942–45 war time)
function zoneOffsetAt(zone, utcMs) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(utcMs)).map(x => [x.type, x.value]));
  const d = new Date(0); d.setUTCFullYear(+p.year, p.month - 1, +p.day); d.setUTCHours(+p.hour % 24, +p.minute, +p.second, 0);
  return (d.getTime() - utcMs) / 3600000;
}
function wallOffset(zone, y, mo, d, h, mi) { const w = new Date(0); w.setUTCFullYear(y, mo - 1, d); w.setUTCHours(h, mi, 0, 0); const o = zoneOffsetAt(zone, w.getTime()); return zoneOffsetAt(zone, w.getTime() - o * 3600000); }
