/* ============================================================================
   1. AUDIO & VOICE ENGINE (Web Audio API + Indonesian SpeechSynthesis)
   ============================================================================ */
const SoundFX = (() => {
  let ctx = null;
  let enabled = true;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone(freq, type, duration, vol = 0.14, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    get enabled() { return enabled; },
    set enabled(v) { enabled = v; },
    pop() {
      playTone(420, 'sine', 0.11, 0.16, 0, 740);
    },
    unpop() {
      playTone(500, 'sine', 0.1, 0.12, 0, 280);
    },
    bubble() {
      [0, 0.09, 0.18, 0.27].forEach((d, i) => {
        playTone(300 + i * 80, 'sine', 0.1, 0.12, d, 620 + i * 90);
      });
    },
    tada() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => playTone(n, 'triangle', 0.24, 0.18, i * 0.09));
    },
    sparkle() {
      const notes = [880, 1174.66, 1318.51, 1760];
      notes.forEach((n, i) => playTone(n, 'sine', 0.18, 0.13, i * 0.06));
    },
    boing() {
      playTone(220, 'sine', 0.32, 0.18, 0, 460);
      playTone(460, 'sine', 0.22, 0.12, 0.14, 260);
    },
    boom() {
      playTone(160, 'sawtooth', 0.28, 0.16, 0, 48);
      playTone(320, 'triangle', 0.22, 0.14, 0.06, 85);
    },
    giggle() {
      playTone(580, 'sine', 0.09, 0.14, 0, 720);
      playTone(680, 'sine', 0.1, 0.14, 0.1, 880);
    }
  };
})();

const BGM = (() => {
  let ctx = null;
  let masterGain = null;
  let mode = 'musicbox'; // 'musicbox' | 'harvest' | 'off'
  let timer = null;
  let step = 0;
  let started = false;
  let ducked = false;

  // Cheerful Music Box melody (C major lullaby-box arpeggio)
  const MUSICBOX_SEQ = [
    [523.25, 0], [659.25, 0], [783.99, 0], [1046.50, 0],
    [987.77, 0], [783.99, 0], [659.25, 0], [783.99, 0],
    [587.33, 0], [698.46, 0], [880.00, 0], [1046.50, 0],
    [987.77, 0], [880.00, 0], [783.99, 0], [659.25, 0],
    [523.25, 0], [659.25, 0], [880.00, 0], [1046.50, 0],
    [1174.66, 0], [1046.50, 0], [880.00, 0], [783.99, 0],
    [698.46, 0], [659.25, 0], [587.33, 0], [659.25, 0],
    [523.25, 0], [0, 0], [783.99, 0], [0, 0]
  ];

  // Warm pastoral Harvest-Moon-style town melody (bouncy lead + cozy bass)
  const HARVEST_SEQ = [
    [523.25, 130.81], [659.25, 0], [783.99, 196.00], [659.25, 0],
    [880.00, 174.61], [783.99, 0], [698.46, 196.00], [659.25, 0],
    [587.33, 146.83], [659.25, 0], [698.46, 196.00], [587.33, 0],
    [523.25, 130.81], [0, 0], [392.00, 196.00], [0, 0],
    [523.25, 130.81], [659.25, 0], [783.99, 196.00], [880.00, 0],
    [987.77, 174.61], [880.00, 0], [783.99, 196.00], [659.25, 0],
    [698.46, 146.83], [659.25, 0], [587.33, 196.00], [587.33, 0],
    [523.25, 130.81], [0, 0], [523.25, 0], [0, 0]
  ];

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = ducked ? 0.05 : 0.16;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playMusicBoxNote(freq) {
    if (!freq || !ctx || !masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const shimmer = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(freq * 2, now);

    const gShim = ctx.createGain();
    gShim.gain.setValueAtTime(0.18, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc.connect(g);
    shimmer.connect(gShim);
    gShim.connect(g);
    g.connect(masterGain);

    osc.start(now);
    shimmer.start(now);
    osc.stop(now + 0.58);
    shimmer.stop(now + 0.58);
  }

  function playHarvestNote(leadFreq, bassFreq) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    if (leadFreq) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(leadFreq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.26);
    }
    if (bassFreq) {
      const bass = ctx.createOscillator();
      const gb = ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(bassFreq, now);
      gb.gain.setValueAtTime(0.001, now);
      gb.gain.linearRampToValueAtTime(0.26, now + 0.02);
      gb.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      bass.connect(gb);
      gb.connect(masterGain);
      bass.start(now);
      bass.stop(now + 0.36);
    }
  }

  function tick() {
    if (mode === 'off') return;
    ensureCtx();
    if (mode === 'musicbox') {
      const [f] = MUSICBOX_SEQ[step % MUSICBOX_SEQ.length];
      playMusicBoxNote(f);
    } else if (mode === 'harvest') {
      const [lead, bass] = HARVEST_SEQ[step % HARVEST_SEQ.length];
      playHarvestNote(lead, bass);
    }
    step++;
  }

  function startLoop() {
    stopLoop();
    if (mode === 'off') return;
    ensureCtx();
    const interval = mode === 'musicbox' ? 320 : 250;
    timer = setInterval(tick, interval);
  }

  function stopLoop() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  return {
    get mode() { return mode; },
    unlock() {
      if (started || mode === 'off') return;
      started = true;
      startLoop();
    },
    cycle() {
      const order = ['musicbox', 'harvest', 'off'];
      mode = order[(order.indexOf(mode) + 1) % order.length];
      step = 0;
      started = true;
      if (mode === 'off') stopLoop();
      else startLoop();
      return mode;
    },
    setDuck(isDucked) {
      ducked = isDucked;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(ducked ? 0.04 : 0.16, ctx.currentTime, 0.08);
      }
    }
  };
})();

const Voice = (() => {
  let autoSpeak = true;
  let preset = 'cimit'; // 'cimit' | 'peri' | 'boneka'
  let selectedVoiceURI = '';

  const PRESETS = {
    cimit:  { label: 'Cimit',      icon: '🐥', pitch: 1.90, rate: 0.98 },
    peri:   { label: 'Kakak Peri', icon: '🧚‍♀️', pitch: 1.65, rate: 0.92 },
    boneka: { label: 'Boneka',     icon: '🧸', pitch: 1.48, rate: 0.88 }
  };

  function getIndonesianVoices() {
    const voices = ('speechSynthesis' in window) ? (window.speechSynthesis.getVoices() || []) : [];
    const idVoices = voices.filter(v => v.lang && /^(id|ms)/i.test(v.lang));
    return idVoices.length ? idVoices : voices;
  }

  function pickCuteIndonesianVoice() {
    const list = getIndonesianVoices();
    if (list.length === 0) return null;
    if (selectedVoiceURI) {
      const exact = list.find(v => v.voiceURI === selectedVoiceURI);
      if (exact) return exact;
    }
    // Prefer female / soft voices and avoid known male names like Andika/Ardi when alternatives exist
    const nonMale = list.filter(v => !/andika|ardi|budi|male|pria|david|george/i.test(v.name));
    const pool = nonMale.length ? nonMale : list;
    const preferred = pool.find(v => /google|damayanti|gadis|female|natural|wavenet|siti/i.test(v.name));
    return preferred || pool[0];
  }

  function speak(text) {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const cfg = PRESETS[preset] || PRESETS.cimit;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'id-ID';
      u.rate = cfg.rate;
      u.pitch = cfg.pitch;
      const cuteVoice = pickCuteIndonesianVoice();
      if (cuteVoice) u.voice = cuteVoice;
      u.onstart = () => BGM.setDuck(true);
      u.onend = () => BGM.setDuck(false);
      u.onerror = () => BGM.setDuck(false);
      window.speechSynthesis.speak(u);
    } catch (e) { BGM.setDuck(false); }
  }

  function stop() {
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch (e) {}
    BGM.setDuck(false);
  }

  return {
    get auto() { return autoSpeak; },
    set auto(v) { autoSpeak = v; if (!v) stop(); },
    get preset() { return preset; },
    set preset(p) { if (PRESETS[p]) preset = p; },
    get selectedVoiceURI() { return selectedVoiceURI; },
    set selectedVoiceURI(uri) { selectedVoiceURI = uri; },
    PRESETS,
    getIndonesianVoices,
    speak,
    stop
  };
})();

/* ============================================================================
   2. ALL 118 ELEMENTS DATA (Indonesian, Kid-Friendly, Real-World Roles & Facts)
   Format: [num, symbol, name, state, cat, color, shape, row, col, tags, role, fact]
   states: 'gas' | 'liquid' | 'solid'
   cats: nonmetal, noble, alkali, alkaline, metalloid, halogen, transition, post, lanthanide, actinide
   ============================================================================ */
const RAW_ELEMENTS = [
  [1,'H','Hidrogen','gas','nonmetal','#38BDF8','cloud',1,1,['fav','body','home'],'Awan gas super ringan di matahari dan air','Hidrogen adalah bahan pembuat air yang kamu minum setiap hari dan juga membuat matahari bersinar terang!'],
  [2,'He','Helium','gas','noble','#F472B6','balloon',1,18,['fav','home'],'Gas pengisi balon ulang tahun yang bisa terbang','Helium sangat ringan sehingga balon berisi helium bisa melayang tinggi ke langit dan bikin suara terdengar lucu!'],
  [3,'Li','Litium','solid','alkali','#FB7185','battery',2,1,['fav','home'],'Logam ringan di dalam baterai mainan dan HP','Litium adalah logam paling ringan di dunia! Dia bekerja keras di dalam baterai mainan, jam, dan HP.'],
  [4,'Be','Berilium','solid','alkaline','#34D399','gem',2,2,[],'Batu permata zamrud hijau yang berkilau','Berilium membuat batu permata zamrud berwarna hijau cantik seperti daun segar!'],
  [5,'B','Boron','solid','metalloid','#A78BFA','gem',2,13,['home'],'Bahan gelas kaca kuat dan slime mainan','Boron sering dipakai membuat gelas laboratorium yang tahan panas dan membantu slime menjadi kenyal!'],
  [6,'C','Karbon','solid','nonmetal','#475569','pencil',2,14,['fav','body','home'],'Ujung pensil hitam sekaligus berlian berkilau!','Ajaib! Isi pensil untuk menggambar dan batu berlian yang berkilau sama-sama terbuat dari Karbon. Tubuh kita juga penuh karbon!'],
  [7,'N','Nitrogen','gas','nonmetal','#60A5FA','cloud',2,15,['fav','body'],'Udara paling banyak yang mengelilingi bumi','Hampir semua udara di sekitar kita adalah Nitrogen! Tumbuhan sangat menyukainya agar bisa tumbuh subur.'],
  [8,'O','Oksigen','gas','nonmetal','#22D3EE','wind',2,16,['fav','body','home'],'Angin segar yang kita hirup saat bernapas','Setiap kali kamu tarik napas dalam-dalam, Oksigen masuk ke paru-parumu supaya badanmu kuat dan semangat bermain!'],
  [9,'F','Fluorin','gas','halogen','#A3E635','tooth',2,17,['fav','body','home'],'Penjaga gigi kuat di dalam pasta gigi','Fluorin membantu melindungi gigimu dari kuman nakal setiap kali kamu sikat gigi pagi dan malam!'],
  [10,'Ne','Neon','gas','noble','#FB923C','neon',2,18,['fav','home'],'Lampu warna-warni yang menyala terang di malam hari','Saat dialiri listrik, gas Neon menyala oranye terang seperti lampu toko yang cantik di malam hari!'],
  [11,'Na','Natrium','solid','alkali','#FBBF24','salt',3,1,['fav','body','home'],'Pasangan Klorin untuk membuat garam dapur','Natrium suka sekali bereaksi heboh dengan air, tapi kalau berteman dengan Klorin, dia jadi garam dapur yang gurih!'],
  [12,'Mg','Magnesium','solid','alkaline','#2DD4BF','plane',3,2,['fav','body'],'Logam ringan yang membuat kembang api putih silau','Magnesium ada di dalam sayuran hijau seperti bayam agar tubuhmu sehat, dan bisa bikin kembang api super terang!'],
  [13,'Al','Aluminium','solid','post','#94A3B8','plane',3,13,['fav','home'],'Bahan pesawat terbang, kaleng minuman, dan kertas foil','Aluminium itu logam yang ringan dan tidak mudah berkarat, jadi cocok untuk membuat sayap pesawat terbang!'],
  [14,'Si','Silikon','solid','metalloid','#818CF8','chip',3,14,['fav','home'],'Bahan pasir pantai, kaca jendela, dan otak komputer','Pasir halus di pantai dan chip pintar di dalam tablet serta komputer semuanya terbuat dari Silikon!'],
  [15,'P','Fosfor','solid','nonmetal','#F97316','match',3,15,['fav','body','home'],'Ujung korek api dan penguat tulang','Fosfor membantu tulang dan gigimu tumbuh kuat, dan dipakai di ujung batang korek api agar bisa menyala!'],
  [16,'S','Belerang','solid','nonmetal','#EAB308','match',3,16,['fav','body'],'Kristal kuning di dekat gunung berapi','Belerang berwarna kuning cerah dan baunya khas seperti telur rebus. Dia juga ada di rambut dan kukumu lho!'],
  [17,'Cl','Klorin','gas','halogen','#84CC16','salt',3,17,['fav','home'],'Pembersih air kolam renang dan teman garam','Klorin menjaga air kolam renang tetap bersih dari kuman, dan bersama Natrium dia menjadi garam di meja makan!'],
  [18,'Ar','Argon','gas','noble','#C084FC','neon',3,18,['home'],'Gas tenang di dalam bola lampu rumah','Argon adalah gas yang sangat santai. Dia tinggal di dalam bohlam lampu supaya kawat lampu tidak cepat putus.'],
  [19,'K','Kalium','solid','alkali','#FACC15','banana',4,1,['fav','body','home'],'Nutrisi penting di dalam buah pisang','Kalau kamu makan pisang, kamu dapat Kalium yang membuat otot kakimu kuat untuk berlari dan melompat!'],
  [20,'Ca','Kalsium','solid','alkaline','#F8FAFC','bone',4,2,['fav','body','home'],'Penguat tulang dan gigi di dalam susu','Minum susu memberi tubuhmu Kalsium supaya tulangmu tinggi kuat dan gigimu sehat untuk tersenyum!'],
  [21,'Sc','Skandium','solid','transition','#38BDF8','plane',4,3,[],'Logam ringan untuk rangka sepeda balap','Skandium membuat sepeda dan tongkat bisbol menjadi super ringan tapi tetap kokoh!'],
  [22,'Ti','Titanium','solid','transition','#64748B','plane',4,4,['fav'],'Logam super kuat untuk roket dan pesawat','Titanium sekuat baja tapi jauh lebih ringan! Astronot memakainya untuk membuat badan roket ke luar angkasa.'],
  [23,'V','Vanadium','solid','transition','#6366F1','shield',4,5,[],'Penguat kunci pas dan pegas mobil','Sedikit Vanadium dicampur ke besi membuat kunci bengkel dan pegas mobil jadi super kuat dan tidak mudah patah!'],
  [24,'Cr','Kromium','solid','transition','#CBD5E1','coin',4,6,['home'],'Pelapis mengkilap pada stang sepeda dan sendok','Pernah lihat stang sepeda yang mengkilap seperti cermin? Itu karena dilapisi Kromium!'],
  [25,'Mn','Mangan','solid','transition','#A855F7','shield',4,7,['body'],'Penguat rel kereta api dan batu baterai','Mangan membantu rel kereta api tetap kuat dilewati kereta yang berat setiap hari.'],
  [26,'Fe','Besi','solid','transition','#EF4444','magnet',4,8,['fav','body','home'],'Logam kuat untuk magnet, jembatan, dan darah kita','Tahukah kamu? Di dalam darah merahmu ada Besi yang mengantar oksigen ke seluruh tubuh! Besi juga suka menempel pada magnet.'],
  [27,'Co','Kobalt','solid','transition','#2563EB','battery',4,9,['home'],'Pewarna biru cantik dan bahan baterai','Kobalt membuat kaca dan keramik berwarna biru laut yang sangat indah, dan juga membantu baterai tahan lama!'],
  [28,'Ni','Nikel','solid','transition','#10B981','battery',4,10,['fav','home'],'Bahan baterai isi ulang dan koin logam','Nikel sering berbentuk baterai yang memberi tenaga pada mainan, dan juga dipakai membuat koin logam mengkilap!'],
  [29,'Cu','Tembaga','solid','transition','#EA580C','wire',4,11,['fav','home'],'Kabel listrik di rumah yang mengalirkan energi','Tembaga berwarna oranye kecokelatan dan sangat pintar mengalirkan listrik, jadi hampir semua kabel di rumah memakai Tembaga!'],
  [30,'Zn','Seng','solid','transition','#94A3B8','shield',4,12,['fav','body','home'],'Pelindung atap rumah dan krim tabir surya','Seng membantu kulitmu terlindungi dari sinar matahari saat main di pantai dan menjaga daya tahan tubuhmu!'],
  [31,'Ga','Galium','solid','post','#60A5FA','drop',4,13,[],'Logam ajaib yang bisa meleleh di telapak tangan','Galium itu logam padat yang unik—kalau dipegang di tangan yang hangat, dia bisa mencair seperti es krim!'],
  [32,'Ge','Germanium','solid','metalloid','#9CA3AF','chip',4,14,[],'Bahan lensa kamera dan alat elektronik','Germanium membantu kamera khusus melihat benda dalam gelap dan dipakai di komponen elektronik.'],
  [33,'As','Arsenik','solid','metalloid','#71717A','chip',4,15,[],'Kristal abu-abu khusus untuk chip lampu LED','Arsenik berbahaya jika disentuh, jadi hanya ilmuwan yang memakainya di pabrik untuk membuat lampu LED mungil.'],
  [34,'Se','Selenium','solid','nonmetal','#F59E0B','bulb',4,16,['body'],'Bahan mesin fotokopi dan nutrisi kacang','Selenium suka cahaya! Dia membantu mesin fotokopi bekerja dan ada sedikit di dalam kacang-kacangan.'],
  [35,'Br','Bromin','liquid','halogen','#B45309','drop',4,17,['fav'],'Cairan merah kecokelatan yang unik','Dari semua unsur bukan logam, hanya Bromin yang berwujud cair di suhu kamar seperti sirup berwarna merah bata!'],
  [36,'Kr','Kripton','gas','noble','#38BDF8','neon',4,18,[],'Gas lampu kilat kamera yang super terang','Namanya mirip planet pahlawan super! Di dunia nyata, Kripton dipakai di lampu kilat foto yang sangat terang.'],
  [37,'Rb','Rubidium','solid','alkali','#E11D48','match',5,1,[],'Pembuat warna ungu kemerahan pada kembang api','Rubidium bisa membuat percikan kembang api berwarna merah keunguan yang memukau!'],
  [38,'Sr','Stronsium','solid','alkaline','#F43F5E','match',5,2,['fav'],'Pembuat warna merah menyala pada kembang api','Kalau kamu melihat kembang api berwarna merah cerah di langit malam, itu adalah sulap dari Stronsium!'],
  [39,'Y','Itrium','solid','transition','#EC4899','bulb',5,3,[],'Pembuat warna merah di layar TV dan lampu LED','Itrium membantu layar TV dan lampu LED memancarkan warna-warna yang jernih dan indah.'],
  [40,'Zr','Zirkonium','solid','transition','#E2E8F0','gem',5,4,[],'Kristal berkilau yang mirip sekali dengan berlian','Zirkonium bisa dibuat menjadi kristal bening berkilau yang sering dipakai untuk perhiasan cantik!'],
  [41,'Nb','Niobium','solid','transition','#0EA5E9','magnet',5,5,[],'Logam untuk magnet super kuat mesin rumah sakit','Niobium dipakai membuat magnet super canggih pada mesin MRI yang bisa melihat bagian dalam tubuh dengan aman.'],
  [42,'Mo','Molibdenum','solid','transition','#64748B','shield',5,6,[],'Logam tahan panas untuk mesin pesawat','Molibdenum tidak mudah meleleh meski terkena api yang sangat panas!'],
  [43,'Tc','Teknesium','solid','transition','#22C55E','atom',5,7,['radioactive'],'Unsur buatan ilmuwan yang membantu dokter','Teknesium adalah unsur pertama yang dibuat manusia di laboratorium, dan membantu dokter memeriksa kesehatan tubuh.'],
  [44,'Ru','Rutenium','solid','transition','#94A3B8','chip',5,8,[],'Pelapis ujung pena dan chip komputer','Rutenium membuat ujung pena mahal menjadi sangat awet dan halus saat dipakai menulis!'],
  [45,'Rh','Rodium','solid','transition','#F1F5F9','coin',5,9,[],'Logam paling mengkilap untuk perhiasan dan knalpot','Rodium sangat langka dan berkilau seperti cermin, serta membantu membuat udara dari knalpot mobil lebih bersih.'],
  [46,'Pd','Paladium','solid','transition','#CBD5E1','coin',5,10,[],'Penyerap gas bersih di mesin mobil','Paladium seperti spons ajaib yang bisa menyerap gas hidrogen hingga ratusan kali ukuran tubuhnya!'],
  [47,'Ag','Perak','solid','transition','#E2E8F0','coin',5,11,['fav','home'],'Bahan sendok mewah, cermin, dan medali juara 2','Perak adalah logam paling berkilau dan paling jago memantulkan cahaya, makanya dipakai melapisi cermin!'],
  [48,'Cd','Kadmium','solid','transition','#F59E0B','battery',5,12,[],'Pewarna kuning cerah cat lukis dan baterai lama','Kadmium dulu sering membuat cat kuning dan merah yang sangat cerah bagi pelukis!'],
  [49,'In','Indium','solid','post','#6366F1','bulb',5,13,['home'],'Lapisan ajaib di layar sentuh tablet dan HP','Saat jarimu menyentuh layar tablet atau HP sekarang, Indium ikut membantu layar merasakan sentuhanmu!'],
  [50,'Sn','Timah','solid','post','#94A3B8','coin',5,14,['fav','home'],'Teman Tembaga pembuat perunggu dan kaleng','Timah itu logam lunak berwarna perak. Kalau dicampur dengan Tembaga, jadilah Perunggu untuk lonceng dan piala!'],
  [51,'Sb','Antimon','solid','metalloid','#78716C','shield',5,15,[],'Bahan penguat mainan dan pencegah api','Antimon membantu bahan kain dan plastik agar tidak mudah terbakar api.'],
  [52,'Te','Telurium','solid','metalloid','#06B6D4','chip',5,16,[],'Bahan panel surya penangkap sinar matahari','Telurium membantu panel surya mengubah cahaya matahari menjadi listrik yang bersih!'],
  [53,'I','Yodium','solid','halogen','#9333EA','drop',5,17,['fav','body','home'],'Obat luka cokelat dan teman pintar di garam','Yodium berwarna ungu gelap, dipakai sebagai obat luka ringan dan dicampur di garam agar otak anak tumbuh cerdas!'],
  [54,'Xe','Xenon','gas','noble','#60A5FA','neon',5,18,[],'Lampu depan mobil super terang dan mesin roket','Gas Xenon menyala biru putih terang pada lampu mobil modern dan juga dipakai mendorong pesawat luar angkasa!'],
  [55,'Cs','Sesium','solid','alkali','#FBBF24','drop',6,1,[],'Logam emas pucat untuk jam paling tepat di dunia','Jam atom yang terbuat dari Sesium sangat akurat—tidak akan telat sedetik pun selama jutaan tahun!'],
  [56,'Ba','Barium','solid','alkaline','#4ADE80','match',6,2,['fav'],'Pembuat warna hijau cerah pada kembang api','Saat kembang api meledak jadi bunga hijau zamrud di langit, itu adalah karya Barium!'],
  [57,'La','Lantanum','solid','lanthanide','#38BDF8','gem',8,4,[],'Bahan lensa kamera dan teropong bintang','Lantanum membuat lensa kamera dan teleskop bisa menangkap gambar jauh dengan sangat tajam!'],
  [58,'Ce','Serium','solid','lanthanide','#F97316','match',8,5,[],'Batu pemantik yang memercikkan api kecil','Serium dipakai di batu pemantik api karena mudah memercikkan bunga api kecil saat digesek!'],
  [59,'Pr','Praseodimium','solid','lanthanide','#10B981','gem',8,6,[],'Kacamata pelindung khusus tukang kaca','Praseodimium membuat kacamata khusus berwarna hijau kuning yang melindungi mata dari cahaya api yang silau.'],
  [60,'Nd','Neodimium','solid','lanthanide','#3B82F6','magnet',8,7,['home'],'Magnet super kuat di dalam headphone dan speaker','Neodimium adalah bahan magnet permanen paling kuat di dunia! Dia membuat suara dari speaker terdengar jernih.'],
  [61,'Pm','Prometium','solid','lanthanide','#22C55E','atom',8,8,['radioactive'],'Cat jam tangan yang menyala dalam gelap','Prometium memancarkan cahaya lembut di tempat gelap seperti kunang-kunang!'],
  [62,'Sm','Samarium','solid','lanthanide','#A855F7','magnet',8,9,[],'Magnet tahan panas untuk gitar listrik','Samarium dipakai pada magnet gitar listrik dan headphone yang tetap kuat meski terasa hangat.'],
  [63,'Eu','Europium','solid','lanthanide','#F43F5E','bulb',8,10,[],'Tinta rahasia berkilau di uang kertas','Europium dipakai sebagai tinta rahasia yang bersinar di bawah sinar khusus agar uang kertas tidak bisa dipalsukan!'],
  [64,'Gd','Gadolinium','solid','lanthanide','#0EA5E9','magnet',8,11,[],'Pembantu foto mesin MRI di rumah sakit','Gadolinium membantu dokter melihat gambar dalam tubuh dengan lebih jelas saat pemeriksaan MRI.'],
  [65,'Tb','Terbium','solid','lanthanide','#4ADE80','bulb',8,12,[],'Pembuat cahaya hijau terang di lampu hemat energi','Terbium memancarkan cahaya hijau segar yang membuat layar dan lampu tampak indah!'],
  [66,'Dy','Disprosium','solid','lanthanide','#06B6D4','magnet',8,13,[],'Penguat magnet pada kincir angin raksasa','Disprosium membantu kincir angin raksasa menghasilkan listrik dari hembusan angin!'],
  [67,'Ho','Holmium','solid','lanthanide','#8B5CF6','magnet',8,14,[],'Salah satu unsur dengan sifat magnet terkuat','Holmium punya kekuatan magnet yang luar biasa dan juga bisa mewarnai kaca menjadi kuning keemasan.'],
  [68,'Er','Erbium','solid','lanthanide','#F472B6','wire',8,15,[],'Penguat sinyal internet di kabel serat optik','Erbium membantu video dan game dari internet melesat super cepat lewat kabel cahaya di bawah laut!'],
  [69,'Tm','Tulium','solid','lanthanide','#14B8A6','bulb',8,16,[],'Alat rontgen mini yang mudah dibawa','Tulium membantu membuat alat foto tulang berukuran kecil yang mudah dibawa ke mana-mana.'],
  [70,'Yb','Iterbium','solid','lanthanide','#6366F1','gem',8,17,[],'Jam atom pintar dan laser laboratorium','Iterbium membantu ilmuwan membuat jam super teliti dan laser khusus.'],
  [71,'Lu','Lutesium','solid','lanthanide','#EC4899','gem',8,18,[],'Kristal langka untuk alat kesehatan canggih','Lutesium adalah anggota terakhir keluarga Lantanida yang sangat langka dan berharga!'],
  [72,'Hf','Hafnium','solid','transition','#64748B','chip',6,4,[],'Bagian mungil di dalam prosesor komputer modern','Hafnium yang sangat kecil membantu komputer modern berpikir jauh lebih cepat!'],
  [73,'Ta','Tantalum','solid','transition','#475569','chip',6,5,['home'],'Komponen super awet di dalam smartphone','Tantalum tidak mudah rusak oleh cairan apa pun dan ada di dalam hampir setiap HP modern!'],
  [74,'W','Wolfram','solid','transition','#F59E0B','bulb',6,6,['fav','home'],'Kawat super kuat di dalam lampu pijar','Wolfram punya titik leleh paling tinggi di antara semua logam—dia tetap kuat meski menyala sangat panas di dalam bohlam!'],
  [75,'Re','Renium','solid','transition','#94A3B8','plane',6,7,[],'Logam tahan panas di mesin pesawat jet','Renium sangat tangguh menghadapi suhu super panas di dalam mesin pesawat terbang jet!'],
  [76,'Os','Osmium','solid','transition','#334155','shield',6,8,[],'Logam paling berat dan padat di seluruh dunia!','Sebuah kelereng kecil dari Osmium terasa jauh lebih berat daripada kelereng besi biasa!'],
  [77,'Ir','Iridium','solid','transition','#818CF8','gem',6,9,[],'Logam langka yang banyak datang dari meteorit','Iridium sangat jarang di bumi, tapi banyak ditemukan di batu meteorit yang jatuh dari luar angkasa zaman dinosaurus!'],
  [78,'Pt','Platina','solid','transition','#E2E8F0','crown',6,10,['fav'],'Logam mulia perak putih yang lebih langka dari emas','Platina sangat berkilau, tidak pernah kusam, dan sering dibuat menjadi cincin serta alat pembersih udara mobil.'],
  [79,'Au','Emas','solid','transition','#FACC15','crown',6,11,['fav','home'],'Logam kuning berkilau untuk mahkota dan medali juara','Emas itu logam yang sangat lembut, tidak pernah berkarat, dan berkilau cantik seperti harta karun bajak laut!'],
  [80,'Hg','Raksa','liquid','transition','#CBD5E1','drop',6,12,['fav'],'Satu-satunya logam yang berbentuk cair!','Ajaib! Raksa adalah logam perak yang cair dan menggelinding seperti tetesan air, dulu dipakai di termometer (tapi tidak boleh disentuh ya!).'],
  [81,'Tl','Talium','solid','post','#9CA3AF','gem',6,13,[],'Logam lunak untuk kaca inframerah khusus','Talium sangat lunak seperti mentega, tapi berbahaya jadi hanya digunakan oleh ilmuwan di pabrik kaca khusus.'],
  [82,'Pb','Timbal','solid','post','#64748B','shield',6,14,['home'],'Logam sangat berat untuk pelindung ruang rontgen','Timbal sangat berat dan padat sehingga dokter memakainya sebagai rompi pelindung di ruang rontgen!'],
  [83,'Bi','Bismut','solid','post','#EC4899','gem',6,15,[],'Kristal logam berbentuk tangga pelangi warna-warni!','Bismut adalah logam paling cantik—kalau dilelehkan lalu didinginkan, dia membentuk kristal kotak-kotak warna pelangi!'],
  [84,'Po','Polonium','solid','post','#22C55E','atom',6,16,['radioactive'],'Pembersih debu statis dan penghangat robot bulan','Polonium menghasilkan panas alami yang bisa menghangatkan robot penjelajah di bulan yang sangat dingin!'],
  [85,'At','Astatin','solid','halogen','#A855F7','atom',6,17,['radioactive'],'Unsur alami paling langka di seluruh bumi','Astatin sangat langka—di seluruh planet bumi, jumlahnya mungkin tidak sampai satu sendok teh!'],
  [86,'Rn','Radon','gas','noble','#4ADE80','neon',6,18,['radioactive'],'Gas mulia berat yang keluar dari dalam tanah','Radon adalah gas mulia yang berat dan berpendar seperti lampu hijau jika didinginkan!'],
  [87,'Fr','Fransium','solid','alkali','#FB7185','atom',7,1,['radioactive'],'Logam super langka yang menghilang dalam sekejap','Fransium sangat pemalu—dia hanya bertahan beberapa menit saja sebelum berubah menjadi unsur lain!'],
  [88,'Ra','Radium','solid','alkaline','#84CC16','atom',7,2,['radioactive'],'Logam yang dulu membuat jarum jam menyala hijau','Radium memancarkan cahaya hijau menyala dalam gelap! Dulu ditemukan oleh ilmuwan hebat bernama Marie Curie.'],
  [89,'Ac','Aktinium','solid','actinide','#38BDF8','atom',9,4,['radioactive'],'Logam perak yang bercahaya biru lembut di gelap','Aktinium memancarkan sinar biru pucat yang keren saat ruangan gelap gulita!'],
  [90,'Th','Torium','solid','actinide','#14B8A6','bulb',9,5,['radioactive'],'Bahan jaring lampu petromaks yang sangat terang','Torium dulu membuat lampu berkemah menyala putih terang sekali di malam hari!'],
  [91,'Pa','Protaktinium','solid','actinide','#6366F1','atom',9,6,['radioactive'],'Logam langka yang hanya ada di laboratorium sains','Protaktinium sangat jarang ditemui dan hanya dipelajari ilmuwan dengan pakaian khusus.'],
  [92,'U','Uranium','solid','actinide','#22C55E','atom',9,7,['fav','radioactive'],'Sumber energi super besar di pembangkit listrik','Sedikit saja Uranium menyimpan energi yang sangat besar, cukup untuk menyalakan lampu ribuan rumah!'],
  [93,'Np','Neptunium','solid','actinide','#3B82F6','atom',9,8,['radioactive'],'Unsur yang diberi nama dari Planet Neptunus','Setelah Uranium (dari Planet Uranus), ilmuwan menamai unsur ini dari Planet Neptunus yang biru!'],
  [94,'Pu','Plutonium','solid','actinide','#10B981','atom',9,9,['radioactive'],'Baterai super awet untuk robot penjelajah Planet Mars','Robot penjelajah di Planet Mars memakai baterai Plutonium agar tetap hangat dan bekerja bertahun-tahun!'],
  [95,'Am','Amerisium','solid','actinide','#F59E0B','atom',9,10,['home','radioactive'],'Penjaga keamanan di dalam detektor asap langit-langit','Amerisium bekerja diam-diam di dalam alarm asap di gedung untuk memberi tahu kalau ada asap kebakaran!'],
  [96,'Cm','Kurium','solid','actinide','#A855F7','atom',9,11,['radioactive'],'Alat pemeriksa batu Mars milik robot luar angkasa','Kurium membantu robot di Planet Mars memeriksa bahan apa saja yang ada di dalam batu Mars!'],
  [97,'Bk','Berkelium','solid','actinide','#EC4899','atom',9,12,['radioactive'],'Unsur buatan laboratorium di kota Berkeley','Berkelium tidak ada di alam bebas—ilmuwan membuatnya di laboratorium khusus untuk penelitian sains!'],
  [98,'Cf','Kalifornium','solid','actinide','#F97316','atom',9,13,['radioactive'],'Pendeteksi emas dan minyak jauh di dalam tanah','Kalifornium membantu alat pemindai menemukan lapisan batu dan logam jauh di bawah tanah!'],
  [99,'Es','Einsteinium','solid','actinide','#8B5CF6','atom',9,14,['radioactive'],'Diberi nama dari ilmuwan jenius Albert Einstein','Unsur bercahaya ini dinamai untuk menghormati Albert Einstein, ilmuwan berambut unik yang super pintar!'],
  [100,'Fm','Fermium','solid','actinide','#06B6D4','atom',9,15,['radioactive'],'Unsur ke-100 yang dibuat para ilmuwan fisika','Fermium adalah unsur nomor 100! Jumlahnya sangat mungil sehingga hanya bisa dilihat dengan alat canggih.'],
  [101,'Md','Mendelevium','solid','actinide','#38BDF8','atom',9,16,['radioactive'],'Dinamai dari penemu Tabel Periodik, Dmitri Mendeleev','Mendelevium menghormati Bapak Dmitri Mendeleev yang menyusun peta Tabel Periodik yang kita mainkan ini!'],
  [102,'No','Nobelium','solid','actinide','#FACC15','atom',9,17,['radioactive'],'Dinamai dari Alfred Nobel, pencetus Hadiah Nobel','Nobelium sangat cepat menghilang dan diberi nama dari tokoh pencetus penghargaan ilmuwan dunia!'],
  [103,'Lr','Lawrensium','solid','actinide','#4ADE80','atom',9,18,['radioactive'],'Penutup keluarga Aktinida yang penuh energi','Lawrensium dibuat dengan menembakkan atom-atom kecil hingga saling bergabung di laboratorium!'],
  [104,'Rf','Ruterfordium','solid','transition','#FB7185','atom',7,4,['radioactive'],'Unsur super berat buatan laboratorium fisika','Ruterfordium hanya hidup beberapa detik saja, dibuat ilmuwan untuk mempelajari rahasia atom!'],
  [105,'Db','Dubnium','solid','transition','#F472B6','atom',7,5,['radioactive'],'Unsur buatan ilmuwan dari kota Dubna','Dubnium adalah unsur super berat yang sangat langka dan tidak ditemukan di alam bebas.'],
  [106,'Sg','Seaborgium','solid','transition','#C084FC','atom',7,6,['radioactive'],'Dinamai dari ilmuwan penemu banyak unsur baru','Seaborgium menghormati Glenn Seaborg, ilmuwan yang membantu menemukan 10 unsur kimia baru!'],
  [107,'Bh','Bohrium','solid','transition','#818CF8','atom',7,7,['radioactive'],'Dinamai dari Niels Bohr, ahli bentuk atom','Bohrium hanya bertahan sekejap mata saat dibuat di mesin penumbuk atom raksasa!'],
  [108,'Hs','Hasium','solid','transition','#60A5FA','atom',7,8,['radioactive'],'Unsur super berat dari negara bagian Hesse, Jerman','Hasium sangat padat dan berat, hanya dibuat beberapa atom saja oleh para ilmuwan.'],
  [109,'Mt','Meitnerium','solid','transition','#34D399','atom',7,9,['radioactive'],'Dinamai dari Lise Meitner, ilmuwan fisika hebat','Meitnerium dibuat untuk menghormati ilmuwan perempuan hebat bernama Lise Meitner!'],
  [110,'Ds','Darmstadtium','solid','transition','#2DD4BF','atom',7,10,['radioactive'],'Unsur buatan dari kota Darmstadt, Jerman','Darmstadtium begitu cepat berubah sehingga lebih cepat dari satu kedipan matamu!'],
  [111,'Rg','Roentgenium','solid','transition','#FBBF24','atom',7,11,['radioactive'],'Dinamai dari penemu sinar rontgen (X-ray)','Roentgenium menghormati Wilhelm Roentgen yang menemukan foto rontgen untuk melihat tulang kita!'],
  [112,'Cn','Kopernisium','solid','transition','#FB923C','atom',7,12,['radioactive'],'Dinamai dari Kopernikus, ahli tata surya','Kopernisium menghormati ilmuwan yang menjelaskan bahwa Bumi mengelilingi Matahari!'],
  [113,'Nh','Nihonium','solid','post','#F43F5E','atom',7,13,['radioactive'],'Unsur pertama yang ditemukan di benua Asia (Jepang)','Nihonium berasal dari kata Nihon (Jepang)—unsur super berat kebanggaan ilmuwan Asia!'],
  [114,'Fl','Flerovium','solid','post','#A855F7','atom',7,14,['radioactive'],'Unsur super berat yang misterius dan langka','Ilmuwan masih terus meneliti Flerovium karena sifatnya yang sangat unik!'],
  [115,'Mc','Moskovium','solid','post','#6366F1','atom',7,15,['radioactive'],'Unsur super berat buatan laboratorium fisika','Moskovium hanya bertahan kurang dari satu detik saat dibuat ilmuwan!'],
  [116,'Lv','Livermorium','solid','post','#0EA5E9','atom',7,16,['radioactive'],'Unsur berat bernomor 116 di ujung tabel','Livermorium dibuat dengan menggabungkan atom Kalsium dan Kurium di mesin super canggih!'],
  [117,'Ts','Tenesin','solid','halogen','#10B981','atom',7,17,['radioactive'],'Anggota terberat keluarga Halogen','Tenesin adalah unsur kedua terakhir di tabel periodik dan sangat langka!'],
  [118,'Og','Oganeson','gas','noble','#EC4899','atom',7,18,['radioactive'],'Juara terakhir nomor 118 di Tabel Periodik!','Oganeson adalah unsur paling berat dan paling ujung di seluruh Tabel Periodik—kamu sudah sampai nomor 118!']
];

const ELEMENTS = RAW_ELEMENTS.map(e => ({
  n: e[0], s: e[1], name: e[2], state: e[3], cat: e[4], color: e[5],
  shape: e[6], row: e[7], col: e[8], tags: e[9], role: e[10], fact: e[11]
}));
const EL_BY_SYM = Object.fromEntries(ELEMENTS.map(e => [e.s, e]));

const STATE_META = {
  gas:    { label: 'Gas / Udara', icon: '☁️', bg: 'bg-sky-100 text-sky-700' },
  liquid: { label: 'Cairan',      icon: '💧', bg: 'bg-cyan-100 text-cyan-700' },
  solid:  { label: 'Padat',       icon: '🧱', bg: 'bg-amber-100 text-amber-800' }
};

const CAT_LABELS = {
  nonmetal: 'Bukan Logam',
  noble: 'Gas Mulia',
  alkali: 'Logam Alkali',
  alkaline: 'Logam Alkali Tanah',
  metalloid: 'Semi Logam',
  halogen: 'Halogen',
  transition: 'Logam Transisi',
  post: 'Logam Lain',
  lanthanide: 'Lantanida',
  actinide: 'Aktinida'
};

const METAL_CATS = new Set(['alkali','alkaline','transition','post','lanthanide','actinide']);

/* ============================================================================
   3. CARTOON SVG CHARACTER GENERATOR (Blinking Eyes, Waving Hands, Real Shapes)
   ============================================================================ */
function renderCartoonSVG(el, mood = 'happy', sizeClass = 'w-full h-full') {
  const c = el.color;
  const isLight = ['#F8FAFC','#F1F5F9','#E2E8F0','#CBD5E1','#FACC15','#FDE047','#EAB308','#A3E635'].includes(c);
  const stroke = '#2B2D42';
  const cheek = '#FF8FAB';

  let face = '';
  if (mood === 'sleepy') {
    face = `
      <path d="M36,52 Q41,56 46,52" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
      <path d="M54,52 Q59,56 64,52" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
      <circle cx="50" cy="62" r="3.5" fill="${stroke}"/>
      <text x="72" y="34" font-size="11" font-weight="800" fill="#6366F1" font-family="Fredoka, sans-serif">Zzz</text>
    `;
  } else if (mood === 'surprised') {
    face = `
      <g class="char-eye">
        <circle cx="40" cy="51" r="5.5" fill="#FFF" stroke="${stroke}" stroke-width="2.5"/>
        <circle cx="40" cy="51" r="2.2" fill="${stroke}"/>
      </g>
      <g class="char-eye">
        <circle cx="60" cy="51" r="5.5" fill="#FFF" stroke="${stroke}" stroke-width="2.5"/>
        <circle cx="60" cy="51" r="2.2" fill="${stroke}"/>
      </g>
      <ellipse cx="50" cy="63" rx="5" ry="6" fill="#EF4444" stroke="${stroke}" stroke-width="2.2"/>
    `;
  } else if (mood === 'excited') {
    face = `
      <path d="M35,51 Q40,45 45,51" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M55,51 Q60,45 65,51" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="33" cy="57" r="4" fill="${cheek}" opacity="0.75"/>
      <circle cx="67" cy="57" r="4" fill="${cheek}" opacity="0.75"/>
      <path d="M41,59 Q50,70 59,59 Z" fill="#FF6B6B" stroke="${stroke}" stroke-width="2.4" stroke-linejoin="round"/>
    `;
  } else {
    face = `
      <g class="char-eye">
        <circle cx="40" cy="51" r="4.6" fill="${stroke}"/>
        <circle cx="38.5" cy="49.3" r="1.7" fill="#FFFFFF"/>
      </g>
      <g class="char-eye">
        <circle cx="60" cy="51" r="4.6" fill="${stroke}"/>
        <circle cx="58.5" cy="49.3" r="1.7" fill="#FFFFFF"/>
      </g>
      <circle cx="32" cy="57" r="3.8" fill="${cheek}" opacity="0.65"/>
      <circle cx="68" cy="57" r="3.8" fill="${cheek}" opacity="0.65"/>
      <path d="M43,59 Q50,66 57,59" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
    `;
  }

  const hands = `
    <g class="char-hand-l">
      <path d="M23,56 Q12,50 11,41" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="10" cy="40" r="4.2" fill="${isLight ? '#FDE68A' : c}" stroke="${stroke}" stroke-width="2.5"/>
    </g>
    <g class="char-hand-r">
      <path d="M77,56 Q88,50 89,41" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="90" cy="40" r="4.2" fill="${isLight ? '#FDE68A' : c}" stroke="${stroke}" stroke-width="2.5"/>
    </g>
  `;

  let body = '';
  switch (el.shape) {
    case 'cloud':
      body = `
        <path d="M26,72 C16,72 12,62 17,53 C15,43 24,33 35,35 C40,23 59,22 65,34 C76,33 85,43 82,54 C88,62 83,72 73,72 Z"
          fill="${c}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M32,37 Q46,29 58,36" fill="none" stroke="#FFF" stroke-width="3" stroke-linecap="round" opacity="0.6"/>
      `;
      break;
    case 'wind':
      body = `
        <path d="M24,68 C14,62 16,44 28,39 C34,25 62,23 71,37 C84,41 87,58 76,68 C67,76 34,76 24,68 Z"
          fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <path d="M16,32 Q28,24 38,30" fill="none" stroke="#0284C7" stroke-width="3" stroke-linecap="round"/>
        <path d="M68,26 Q82,22 86,32" fill="none" stroke="#0284C7" stroke-width="3" stroke-linecap="round"/>
        <path d="M22,78 Q48,85 76,77" fill="none" stroke="#7DD3FC" stroke-width="3.5" stroke-linecap="round"/>
      `;
      break;
    case 'balloon':
      body = `
        <path d="M50,76 Q46,85 52,92" fill="none" stroke="${stroke}" stroke-width="2.8" stroke-linecap="round"/>
        <polygon points="46,75 54,75 50,80" fill="${c}" stroke="${stroke}" stroke-width="2.5"/>
        <ellipse cx="50" cy="48" rx="28" ry="30" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <ellipse cx="38" cy="34" rx="6" ry="10" transform="rotate(-20 38 34)" fill="#FFF" opacity="0.45"/>
      `;
      break;
    case 'wire':
      body = `
        <path d="M50,24 C50,12 68,12 68,20" fill="none" stroke="#F97316" stroke-width="6" stroke-linecap="round"/>
        <rect x="64" y="14" width="12" height="10" rx="2" fill="#FDE047" stroke="${stroke}" stroke-width="2.5"/>
        <path d="M76,17 L82,17 M76,21 L82,21" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round"/>
        <rect x="23" y="29" width="54" height="48" rx="18" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <path d="M25,40 L75,40 M25,67 L75,67" stroke="#9A3412" stroke-width="2.5" opacity="0.45"/>
        <path d="M31,34 L69,34" stroke="#FDBA74" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
      `;
      break;
    case 'battery':
      body = `
        <rect x="41" y="17" width="18" height="9" rx="3" fill="#CBD5E1" stroke="${stroke}" stroke-width="3"/>
        <rect x="25" y="25" width="50" height="54" rx="12" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <rect x="27" y="27" width="46" height="12" rx="6" fill="#FFFFFF" opacity="0.3"/>
        <text x="50" y="37" text-anchor="middle" font-size="11" font-weight="900" fill="${stroke}">+</text>
        <path d="M47,69 L53,69" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
      `;
      break;
    case 'neon':
      body = `
        <circle cx="50" cy="48" r="31" fill="${c}" opacity="0.22"/>
        <rect x="24" y="26" width="52" height="50" rx="24" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <path d="M35,34 Q50,28 65,34" fill="none" stroke="#FFF" stroke-width="3.5" stroke-linecap="round" opacity="0.75"/>
        <path d="M50,12 L50,18 M20,20 L25,24 M80,20 L75,24" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>
      `;
      break;
    case 'crown':
      body = `
        <path d="M23,72 L20,34 L36,44 L50,24 L64,44 L80,34 L77,72 Z" fill="${c}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <circle cx="50" cy="22" r="4.5" fill="#EF4444" stroke="${stroke}" stroke-width="2"/>
        <circle cx="20" cy="32" r="3.5" fill="#38BDF8" stroke="${stroke}" stroke-width="2"/>
        <circle cx="80" cy="32" r="3.5" fill="#38BDF8" stroke="${stroke}" stroke-width="2"/>
      `;
      break;
    case 'coin':
      body = `
        <circle cx="50" cy="52" r="29" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <circle cx="50" cy="52" r="22" fill="none" stroke="#FFF" stroke-width="2.5" stroke-dasharray="5 4" opacity="0.75"/>
        <path d="M34,34 L42,29" stroke="#FFF" stroke-width="3.5" stroke-linecap="round" opacity="0.8"/>
      `;
      break;
    case 'magnet':
      body = `
        <rect x="23" y="28" width="54" height="50" rx="20" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <rect x="29" y="17" width="14" height="14" rx="4" fill="#CBD5E1" stroke="${stroke}" stroke-width="3"/>
        <rect x="57" y="17" width="14" height="14" rx="4" fill="#CBD5E1" stroke="${stroke}" stroke-width="3"/>
        <path d="M46,23 L54,23" stroke="#FACC15" stroke-width="3" stroke-linecap="round"/>
      `;
      break;
    case 'pencil':
      body = `
        <polygon points="50,14 66,30 34,30" fill="#FDE68A" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="50,14 55,21 45,21" fill="#1E293B"/>
        <rect x="26" y="30" width="48" height="48" rx="12" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <rect x="26" y="68" width="48" height="11" rx="5" fill="#FB7185" stroke="${stroke}" stroke-width="3"/>
      `;
      break;
    case 'bone':
      body = `
        <rect x="25" y="28" width="50" height="50" rx="14" fill="#FFFFFF" stroke="${stroke}" stroke-width="3.5"/>
        <path d="M25,38 L37,22 L63,22 L75,38 Z" fill="#BAE6FD" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <rect x="33" y="16" width="34" height="7" rx="3" fill="#38BDF8" stroke="${stroke}" stroke-width="2.5"/>
      `;
      break;
    case 'salt':
      body = `
        <rect x="23" y="26" width="54" height="52" rx="13" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <path d="M31,34 L46,34" stroke="#FFF" stroke-width="4" stroke-linecap="round" opacity="0.65"/>
        <circle cx="74" cy="25" r="4" fill="#FDE047" stroke="${stroke}" stroke-width="2"/>
      `;
      break;
    case 'drop':
      body = `
        <path d="M50,17 C50,17 78,44 78,59 C78,73 66,81 50,81 C34,81 22,73 22,59 C22,44 50,17 50,17 Z"
          fill="${c}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M36,48 Q33,57 38,65" fill="none" stroke="#FFF" stroke-width="3.5" stroke-linecap="round" opacity="0.65"/>
      `;
      break;
    case 'tooth':
      body = `
        <path d="M26,38 C26,24 44,24 50,31 C56,24 74,24 74,38 C74,56 70,78 60,78 C54,78 53,68 50,68 C47,68 46,78 40,78 C30,78 26,56 26,38 Z"
          fill="#FFFFFF" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <circle cx="76" cy="26" r="5" fill="${c}" stroke="${stroke}" stroke-width="2"/>
      `;
      break;
    case 'banana':
      body = `
        <rect x="24" y="26" width="52" height="52" rx="24" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <path d="M46,26 Q50,15 56,18" fill="none" stroke="#78350F" stroke-width="5" stroke-linecap="round"/>
        <path d="M34,36 Q30,48 34,60" fill="none" stroke="#FFF" stroke-width="3.5" stroke-linecap="round" opacity="0.6"/>
      `;
      break;
    case 'plane':
      body = `
        <polygon points="50,16 74,40 74,72 50,80 26,72 26,40" fill="${c}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <polygon points="26,52 12,64 26,67" fill="#38BDF8" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round"/>
        <polygon points="74,52 88,64 74,67" fill="#38BDF8" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round"/>
      `;
      break;
    case 'chip':
      body = `
        <path d="M35,19 L35,26 M50,19 L50,26 M65,19 L65,26 M35,76 L35,83 M50,76 L50,83 M65,76 L65,83" stroke="${stroke}" stroke-width="3.5" stroke-linecap="round"/>
        <rect x="23" y="26" width="54" height="50" rx="10" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <rect x="30" y="33" width="40" height="36" rx="6" fill="#FFFFFF" opacity="0.22"/>
      `;
      break;
    case 'match':
      body = `
        <path d="M50,14 C62,25 75,38 75,55 C75,70 64,79 50,79 C36,79 25,70 25,55 C25,38 38,25 50,14 Z"
          fill="${c}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M50,24 C57,33 62,40 62,50 C62,57 57,62 50,62 C43,62 38,57 38,50 C38,40 43,33 50,24 Z"
          fill="#FEF08A" opacity="0.5"/>
      `;
      break;
    case 'atom':
      body = `
        <g class="char-orbit">
          <ellipse cx="50" cy="52" rx="38" ry="15" fill="none" stroke="${c}" stroke-width="3" opacity="0.85"/>
          <ellipse cx="50" cy="52" rx="38" ry="15" transform="rotate(60 50 52)" fill="none" stroke="#FDE047" stroke-width="2.5" opacity="0.8"/>
          <circle cx="88" cy="52" r="4" fill="#FDE047" stroke="${stroke}" stroke-width="1.8"/>
        </g>
        <circle cx="50" cy="52" r="25" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
      `;
      break;
    case 'gem':
      body = `
        <polygon points="34,24 66,24 80,44 50,80 20,44" fill="${c}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M22,44 L78,44 M34,24 L42,44 M66,24 L58,44" stroke="#FFF" stroke-width="2.2" opacity="0.55"/>
      `;
      break;
    case 'bulb':
      body = `
        <rect x="40" y="72" width="20" height="10" rx="4" fill="#94A3B8" stroke="${stroke}" stroke-width="3"/>
        <circle cx="50" cy="48" r="28" fill="${c}" stroke="${stroke}" stroke-width="3.5"/>
        <path d="M50,10 L50,16 M22,22 L27,26 M78,22 L73,26" stroke="#F59E0B" stroke-width="3.5" stroke-linecap="round"/>
      `;
      break;
    default:
      body = `
        <path d="M24,28 L50,20 L76,28 L76,56 C76,70 50,81 50,81 C50,81 24,70 24,56 Z"
          fill="${c}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M32,33 L50,27 L68,33" fill="none" stroke="#FFF" stroke-width="3" stroke-linecap="round" opacity="0.5"/>
      `;
      break;
  }

  return `
    <svg viewBox="0 0 100 100" class="char-svg ${sizeClass}" aria-hidden="true">
      <g class="char-body">
        ${hands}
        ${body}
        ${face}
      </g>
    </svg>
  `;
}

/* ============================================================================
   4. TWO-LAYER REACTION ENGINE
   Layer 1: 48 Handcrafted Iconic Recipes
   Layer 2: Smart Rule-Based Category Engine (Alloys, Noble Gas, Radioactive, etc.)
   ============================================================================ */
function pairKey(a, b) {
  return [a, b].sort().join('+');
}

const RECIPES = {
  [pairKey('H','O')]:  { title:'Air Segar!', chem:'Dihidrogen Monoksida (Air)', formula:'H₂O', emoji:'💧', fx:'splash', bg:'#E0F2FE', desc:'Hore! Hidrogen dan Oksigen bergabung jadi Air jernih yang segar untuk diminum dan main hujan-hujanan!' },
  [pairKey('Na','Cl')]:{ title:'Garam Dapur!', chem:'Natrium Klorida', formula:'NaCl', emoji:'🧂', fx:'sparkle', bg:'#FEF9C3', desc:'Ajaib! Natrium dan Klorin berubah jadi kristal Garam Dapur yang bikin sup dan telur dadar jadi gurih!' },
  [pairKey('C','O')]:  { title:'Gelembung Soda!', chem:'Karbon Dioksida', formula:'CO₂', emoji:'🫧', fx:'bubble', bg:'#F0FDFA', desc:'Cssss! Karbon dan Oksigen membuat gelembung soda yang menggelitik lidah dan disukai tanaman!' },
  [pairKey('H','H')]:  { title:'Balon Gas Super Ringan!', chem:'Gas Dihidrogen', formula:'H₂', emoji:'🎈', fx:'bubble', bg:'#E0F2FE', desc:'Dua Hidrogen bergandengan jadi gas super ringan yang bisa melayang tinggi ke awan!' },
  [pairKey('O','O')]:  { title:'Udara Segar Bernapas!', chem:'Gas Dioksigen', formula:'O₂', emoji:'🌬️', fx:'sparkle', bg:'#ECFEFF', desc:'Dua Oksigen bersatu menjadi udara segar yang kita hirup setiap detik supaya badan sehat!' },
  [pairKey('C','C')]:  { title:'Berlian Berkilau!', chem:'Alotrop Karbon (Intan)', formula:'C (Intan)', emoji:'💎', fx:'sparkle', bg:'#EEF2FF', desc:'Wow! Saat Karbon saling berpelukan erat sekali, mereka berubah jadi Berlian yang super keras dan berkilau!' },
  [pairKey('Au','Au')]:{ title:'Harta Karun Emas!', chem:'Logam Emas Murni', formula:'Au', emoji:'👑', fx:'sparkle', bg:'#FEF3C7', desc:'Emas berkumpul jadi batangan harta karun berkilau yang tidak pernah berkarat!' },
  [pairKey('Fe','Fe')]:{ title:'Magnet Super Kuat!', chem:'Logam Besi Feromagnetik', formula:'Fe', emoji:'🧲', fx:'sparkle', bg:'#FEE2E2', desc:'Besi-besi bersatu membentuk magnet kuat yang bisa menarik klip kertas!' },

  [pairKey('Cu','Sn')]:{ title:'Perunggu (Lonceng & Piala)!', chem:'Perunggu (Paduan Tembaga-Timah)', formula:'Cu + Sn', emoji:'🔔', fx:'sparkle', bg:'#FFEDD5', desc:'Tembaga + Timah jadi Perunggu! Logam keren ini dipakai membuat lonceng sekolah, patung, dan medali!' },
  [pairKey('Cu','Zn')]:{ title:'Kuningan (Terompet Emas)!', chem:'Kuningan (Paduan Tembaga-Seng)', formula:'Cu + Zn', emoji:'🎺', fx:'sparkle', bg:'#FEF9C3', desc:'Tembaga + Seng menghasilkan Kuningan yang berkilau seperti emas dan dipakai membuat terompet musik!' },
  [pairKey('Fe','C')]: { title:'Baja Super Kuat!', chem:'Baja Karbon (Paduan Besi-Karbon)', formula:'Fe + C', emoji:'🛡️', fx:'sparkle', bg:'#E2E8F0', desc:'Besi + Karbon menjadi Baja! Baja jauh lebih kuat dari besi biasa, dipakai membangun jembatan dan kereta!' },
  [pairKey('Fe','Cr')]:{ title:'Sendok Anti Karat!', chem:'Baja Tahan Karat (Stainless Steel)', formula:'Fe + Cr', emoji:'🥄', fx:'sparkle', bg:'#F1F5F9', desc:'Besi + Kromium jadi Baja Tahan Karat! Sendok, garpu, dan panci di dapur tetap mengkilap karena ini!' },
  [pairKey('Au','Cu')]:{ title:'Emas Merah Muda!', chem:'Emas Merah Muda (Rose Gold)', formula:'Au + Cu', emoji:'🌸', fx:'sparkle', bg:'#FFE4E6', desc:'Emas kuning dicampur Tembaga oranye berubah jadi Emas Merah Muda (Rose Gold) yang cantik sekali!' },
  [pairKey('Au','Ag')]:{ title:'Emas Putih Berkilau!', chem:'Elektron / Emas Putih (Paduan Au-Ag)', formula:'Au + Ag', emoji:'✨', fx:'sparkle', bg:'#F8FAFC', desc:'Emas dan Perak berpadu menjadi logam perhiasan berkilau yang sangat mewah!' },
  [pairKey('Cu','Ni')]:{ title:'Koin Uang Logam!', chem:'Kupronikel (Paduan Tembaga-Nikel)', formula:'Cu + Ni', emoji:'🪙', fx:'sparkle', bg:'#ECFDF5', desc:'Tembaga + Nikel menghasilkan logam kuat anti karat yang dipakai mencetak koin uang logam!' },
  [pairKey('Ni','Fe')]:{ title:'Batu Meteorit Luar Angkasa!', chem:'Kamacite / Taenite (Paduan Besi-Nikel)', formula:'Fe + Ni', emoji:'☄️', fx:'boom', bg:'#EDE9FE', desc:'Wuuush! Nikel dan Besi adalah bahan utama batu meteorit yang melesat dari luar angkasa!' },
  [pairKey('Ti','Al')]:{ title:'Sayap Pesawat Terbang!', chem:'Titanium Aluminida', formula:'TiAl', emoji:'✈️', fx:'sparkle', bg:'#E0F2FE', desc:'Titanium + Aluminium jadi logam super ringan tapi sangat kuat untuk membuat pesawat terbang dan roket!' },
  [pairKey('Al','Mg')]:{ title:'Rangka Sepeda Ringan!', chem:'Magnalium (Paduan Aluminium-Magnesium)', formula:'Al + Mg', emoji:'🚲', fx:'sparkle', bg:'#CCFBF1', desc:'Aluminium + Magnesium membuat sepeda anak jadi enteng dikayuh tapi tetap kokoh!' },
  [pairKey('Pb','Sn')]:{ title:'Timah Solder Elektronik!', chem:'Paduan Solder Timbal-Timah', formula:'Pb + Sn', emoji:'🔧', fx:'sparkle', bg:'#F1F5F9', desc:'Timbal + Timah mudah meleleh dan dipakai tukang servis menyambung kabel mainan elektronik!' },
  [pairKey('Hg','Ag')]:{ title:'Logam Cair Berkilau!', chem:'Amalgam Perak-Raksa', formula:'Ag + Hg', emoji:'🪞', fx:'splash', bg:'#E2E8F0', desc:'Raksa cair memeluk Perak menjadi campuran berkilau seperti cermin cair!' },
  [pairKey('W','C')]:  { title:'Mata Bor Super Keras!', chem:'Tungsten Karbida (Wolfram Karbida)', formula:'WC', emoji:'⚙️', fx:'sparkle', bg:'#FEF3C7', desc:'Wolfram + Karbon membentuk bahan yang hampir sekeras berlian!' },

  [pairKey('Mg','O')]: { title:'Kembang Api Putih Terang!', chem:'Magnesium Oksida', formula:'MgO', emoji:'🎇', fx:'firework', bg:'#FEF9C3', desc:'BUM! Magnesium + Oksigen menyala putih terang sekali seperti kembang api tahun baru!' },
  [pairKey('Sr','O')]: { title:'Kembang Api Merah Menyala!', chem:'Stronsium Oksida', formula:'SrO', emoji:'🎆', fx:'firework', bg:'#FFE4E6', desc:'DOR! Stronsium membuat kembang api mekar warna merah cerah di langit malam!' },
  [pairKey('Sr','Cl')]:{ title:'Kembang Api Merah Rubi!', chem:'Stronsium Klorida', formula:'SrCl₂', emoji:'🎆', fx:'firework', bg:'#FFE4E6', desc:'Waaah! Langit malam dipenuhi bunga api merah menyala dari Stronsium dan Klorin!' },
  [pairKey('Ba','Cl')]:{ title:'Kembang Api Hijau Zamrud!', chem:'Barium Klorida', formula:'BaCl₂', emoji:'🎇', fx:'firework', bg:'#DCFCE7', desc:'BUM! Barium + Klorin menciptakan kembang api hijau berkilau yang indah!' },
  [pairKey('Ba','O')]: { title:'Cahaya Hijau Kembang Api!', chem:'Barium Oksida', formula:'BaO', emoji:'🎇', fx:'firework', bg:'#DCFCE7', desc:'Barium menyala hijau cerah seperti daun ajaib di langit malam!' },
  [pairKey('Cu','Cl')]:{ title:'Kembang Api Biru Toska!', chem:'Tembaga(II) Klorida', formula:'CuCl₂', emoji:'🎆', fx:'firework', bg:'#CFFAFE', desc:'Keren! Tembaga + Klorin membuat api berubah warna jadi biru kehijauan!' },
  [pairKey('Na','O')]: { title:'Letupan Api Kuning Lucu!', chem:'Natrium Oksida', formula:'Na₂O', emoji:'💥', fx:'boom', bg:'#FEF3C7', desc:'POP! Natrium sangat bersemangat saat bertemu Oksigen sampai mengeluarkan letupan kuning lucu!' },
  [pairKey('K','O')]:  { title:'Percikan Api Ungu!', chem:'Kalium Oksida', formula:'K₂O', emoji:'💥', fx:'boom', bg:'#F3E8FF', desc:'Wuuush! Kalium langsung melompat kegirangan dengan percikan warna ungu!' },
  [pairKey('Na','H')]: { title:'Busa Letupan Ajaib!', chem:'Natrium Hidrida', formula:'NaH', emoji:'💥', fx:'boom', bg:'#FFEDD5', desc:'Blub-POP! Natrium dan Hidrogen bereaksi seru penuh busa dan letupan kecil!' },

  [pairKey('Fe','O')]: { title:'Karat Oranye!', chem:'Besi(III) Oksida (Karat Besi)', formula:'Fe₂O₃', emoji:'🦀', fx:'bubble', bg:'#FFEDD5', desc:'Oh! Kalau Besi kena Oksigen dan air terlalu lama, warnanya berubah jadi oranye kecokelatan yang disebut Karat!' },
  [pairKey('Cu','O')]: { title:'Patung Hijau Toska!', chem:'Tembaga(II) Oksida', formula:'CuO', emoji:'🗽', fx:'sparkle', bg:'#CCFBF1', desc:'Tembaga yang lama kena udara berubah warna jadi hijau toska cantik, seperti Patung Liberty!' },
  [pairKey('Si','O')]: { title:'Pasir Pantai & Kaca!', chem:'Silikon Dioksida (Silika)', formula:'SiO₂', emoji:'🏖️', fx:'sparkle', bg:'#FEF3C7', desc:'Silikon + Oksigen adalah bahan pasir lembut di pantai, dan kalau dipanaskan berubah jadi Kaca jendela!' },
  [pairKey('Al','O')]: { title:'Batu Permata Rubi & Safir!', chem:'Aluminium Oksida (Korundum)', formula:'Al₂O₃', emoji:'💎', fx:'sparkle', bg:'#FCE7F3', desc:'Luar biasa! Aluminium + Oksigen membentuk kristal super keras yang jadi batu permata Rubi dan Safir!' },
  [pairKey('Ca','P')]: { title:'Tulang & Gigi Super Kuat!', chem:'Kalsium Fosfat (Hidroksiapatit)', formula:'Ca₃(PO₄)₂', emoji:'🦴', fx:'sparkle', bg:'#F0F9FF', desc:'Kalsium + Fosfor bekerja sama membangun tulang dan gigimu agar kuat saat tumbuh besar!' },
  [pairKey('Na','F')]: { title:'Pelindung Pasta Gigi!', chem:'Natrium Fluorida', formula:'NaF', emoji:'🪥', fx:'bubble', bg:'#ECFDF5', desc:'Natrium + Fluorin ada di dalam pasta gigi untuk mengusir kuman dan menjaga gigimu berkilau!' },
  [pairKey('Ca','F')]: { title:'Kristal Pelangi Fluorit!', chem:'Kalsium Fluorida (Fluorit)', formula:'CaF₂', emoji:'🔮', fx:'sparkle', bg:'#F3E8FF', desc:'Kalsium + Fluorin membentuk batu kristal cantik warna-warni yang bisa berpendar!' },
  [pairKey('Li','Co')]:{ title:'Baterai HP Super Kuat!', chem:'Litium Kobalt Oksida', formula:'LiCoO₂', emoji:'🔋', fx:'sparkle', bg:'#DBEAFE', desc:'Litium + Kobalt bergabung jadi baterai isi ulang yang memberi tenaga pada HP dan mainan!' },
  [pairKey('Zn','O')]: { title:'Krim Tabir Surya Pantai!', chem:'Seng Oksida', formula:'ZnO', emoji:'🧴', fx:'bubble', bg:'#FEF9C3', desc:'Seng + Oksigen jadi krim putih lembut yang melindungi kulitmu dari panas matahari di pantai!' },
  [pairKey('Ti','O')]: { title:'Cat Putih Cemerlang!', chem:'Titanium Dioksida', formula:'TiO₂', emoji:'🎨', fx:'splash', bg:'#F8FAFC', desc:'Titanium + Oksigen membuat warna putih paling cerah untuk cat dinding, kertas gambar, dan kue!' },
  [pairKey('Fe','S')]: { title:'Emas Palsu (Pirit)!', chem:'Besi Disulfida (Mineral Pirit)', formula:'FeS₂', emoji:'🪨', fx:'sparkle', bg:'#FEF3C7', desc:'Hihi! Besi + Belerang membentuk batu berkilau keemasan yang sering dikira emas asli oleh penjelajah!' },
  [pairKey('N','H')]:  { title:'Vitamin Tanaman Hijau!', chem:'Amonia', formula:'NH₃', emoji:'🌱', fx:'bubble', bg:'#DCFCE7', desc:'Nitrogen + Hidrogen membantu petani membuat pupuk agar sayur dan buah tumbuh subur!' },
  [pairKey('N','O')]:  { title:'Gas Ketawa Lucu!', chem:'Dinitrogen Monoksida', formula:'N₂O', emoji:'😂', fx:'bubble', bg:'#E0F2FE', desc:'Hihihi! Nitrogen + Oksigen bisa membuat gas khusus dokter gigi yang bikin orang terasa rileks dan tersenyum!' },
  [pairKey('C','H')]:  { title:'Api Biru Kompor Dapur!', chem:'Metana (Gas Alam)', formula:'CH₄', emoji:'🔥', fx:'boom', bg:'#FFEDD5', desc:'Karbon + Hidrogen menjadi gas dapur yang membantu Ibu memasak makanan enak di rumah!' },
  [pairKey('He','H')]: { title:'Bintang Bersinar di Langit!', chem:'Reaksi Fusi Hidrogen → Helium', formula:'H + H → He', emoji:'⭐', fx:'firework', bg:'#FEF3C7', desc:'Waaah! Di dalam matahari dan bintang-bintang di langit, Hidrogen berubah menjadi Helium dan memancarkan cahaya!' },
  [pairKey('K','I')]:  { title:'Garam Pintar Beryodium!', chem:'Kalium Iodida', formula:'KI', emoji:'🧠', fx:'sparkle', bg:'#F3E8FF', desc:'Kalium + Yodium dicampur sedikit ke garam dapur supaya anak-anak tumbuh sehat dan pintar!' },
  [pairKey('H','Cl')]: { title:'Cairan Pencerna Makanan!', chem:'Asam Klorida', formula:'HCl', emoji:'🫧', fx:'bubble', bg:'#ECFCCB', desc:'Tahukah kamu? Di dalam perut kita ada sedikit cairan ini untuk membantu menghancurkan makanan yang kita makan!' },
  [pairKey('Ne','Ar')]:{ title:'Lampu Neon Pelangi!', chem:'Campuran Gas Mulia Neon-Argon', formula:'Ne + Ar', emoji:'🌈', fx:'firework', bg:'#FCE7F3', desc:'Meskipun gas mulia tidak menyatu, Neon dan Argon bersama-sama menyalakan lampu warna-warni yang keren!' }
};

function mixElements(elA, elB) {
  const key = pairKey(elA.s, elB.s);
  if (RECIPES[key]) {
    return { id: key, layer: 1, ...RECIPES[key] };
  }

  const ANION_MAP = {
    O: 'Oksida', N: 'Nitrida', F: 'Fluorida', Cl: 'Klorida',
    Br: 'Bromida', I: 'Iodida', S: 'Sulfida', C: 'Karbida',
    H: 'Hidrida', P: 'Fosfida', At: 'Astatida', Ts: 'Tenesida'
  };

  if (elA.s === elB.s) {
    if (elA.state === 'gas') {
      return {
        id: key, layer: 2,
        title: `Awan Besar ${elA.name}!`,
        chem: `Unsur Gas Murni ${elA.name}`,
        formula: `${elA.s}₂ / ${elA.s}`,
        emoji: '☁️', fx: 'bubble', bg: '#E0F2FE',
        desc: `Dua karakter ${elA.name} bergabung menjadi awan gas raksasa yang melayang riang!`
      };
    }
    if (elA.state === 'liquid') {
      return {
        id: key, layer: 2,
        title: `Tetesan Raksasa ${elA.name}!`,
        chem: `Unsur Cair Murni ${elA.name}`,
        formula: `${elA.s} + ${elA.s}`,
        emoji: '💧', fx: 'splash', bg: '#CFFAFE',
        desc: `Plung! Dua tetes ${elA.name} menyatu jadi bola cairan raksasa yang memantul-mantul!`
      };
    }
    return {
      id: key, layer: 2,
      title: `Bongkahan Super ${elA.name}!`,
      chem: `Unsur Padat Murni ${elA.name}`,
      formula: `${elA.s} × 2`,
      emoji: '🧱', fx: 'sparkle', bg: '#FEF3C7',
      desc: `Dua ${elA.name} saling menempel erat membentuk bongkahan ${elA.name} super besar yang mengkilap!`
    };
  }

  if (elA.cat === 'noble' || elB.cat === 'noble') {
    const noble = elA.cat === 'noble' ? elA : elB;
    const other = elA.cat === 'noble' ? elB : elA;
    return {
      id: key, layer: 2, mood: 'sleepy',
      title: `${noble.name} Lagi Santai!`,
      chem: `Tidak Bereaksi (Gas Mulia Stabil)`,
      formula: `${elA.s}  💤  ${elB.s}`,
      emoji: '😴', fx: 'boing', bg: '#F3E8FF',
      desc: `Zzz... ${noble.name} adalah Gas Mulia yang sudah sangat nyaman sendiri! Dia melambaikan tangan ke ${other.name} dan bilang, "Aku mau santai dulu ya!"`
    };
  }

  if (elA.tags.includes('radioactive') || elB.tags.includes('radioactive')) {
    return {
      id: key, layer: 2, mood: 'surprised',
      title: `Energi Bercahaya ${elA.name}-${elB.name}!`,
      chem: `Campuran Radioaktif ${elA.name}-${elB.name}`,
      formula: `☢️ ${elA.s} + ${elB.s}`,
      emoji: '⚡', fx: 'firework', bg: '#DCFCE7',
      desc: `Wuuuush! Karena ada unsur radioaktif, tabung reaksi langsung menyala hijau neon dan memancarkan energi besar!`
    };
  }

  const aMetal = METAL_CATS.has(elA.cat);
  const bMetal = METAL_CATS.has(elB.cat);

  if (aMetal && bMetal) {
    return {
      id: key, layer: 2, isAlloy: true,
      colorA: elA.color, colorB: elB.color,
      title: `Paduan Logam ${elA.name}-${elB.name}!`,
      chem: `Aloi / Paduan Logam ${elA.name}-${elB.name}`,
      formula: `${elA.s} + ${elB.s}`,
      emoji: '🛡️', fx: 'sparkle', bg: '#FEF3C7',
      desc: `Keren! Saat logam ${elA.name} dilelehkan bersama logam ${elB.name}, mereka bergabung jadi Paduan Logam baru yang kuat dan berkilau dengan warna campuran!`
    };
  }

  if ((elA.cat === 'alkali' && elB.cat === 'halogen') || (elB.cat === 'alkali' && elA.cat === 'halogen')) {
    const metal = elA.cat === 'alkali' ? elA : elB;
    const halo = elA.cat === 'halogen' ? elA : elB;
    const anion = ANION_MAP[halo.s] || `${halo.name}ida`;
    return {
      id: key, layer: 2,
      title: `Kristal Garam ${metal.name} ${anion}!`,
      chem: `Garam Halida: ${metal.name} ${anion}`,
      formula: `${metal.s}${halo.s}`,
      emoji: '🧂', fx: 'boom', bg: '#FEF9C3',
      desc: `POP! Logam Alkali dan Halogen suka sekali berteman! Mereka langsung membentuk kristal garam ${metal.name} ${anion} yang berkilau!`
    };
  }

  if ((aMetal && elB.state === 'gas') || (bMetal && elA.state === 'gas')) {
    const metal = aMetal ? elA : elB;
    const gas = aMetal ? elB : elA;
    const anion = ANION_MAP[gas.s] || gas.name;
    return {
      id: key, layer: 2,
      title: `Lapisan Ajaib ${metal.name}!`,
      chem: `Senyawa ${metal.name} ${anion}`,
      formula: `${metal.s} + ${gas.s}`,
      emoji: '✨', fx: 'bubble', bg: '#E0F2FE',
      desc: `Angin ${gas.name} menyelimuti logam ${metal.name} dan membentuk lapisan senyawa ${metal.name} ${anion} di permukaannya!`
    };
  }

  if (elA.state === 'gas' && elB.state === 'gas') {
    return {
      id: key, layer: 2,
      title: `Awan Pelangi ${elA.name} & ${elB.name}!`,
      chem: `Campuran Gas ${elA.name}-${elB.name}`,
      formula: `${elA.s} + ${elB.s}`,
      emoji: '🌈', fx: 'bubble', bg: '#E0F2FE',
      desc: `Wuuush! Dua gas menari berputar-putar bersama membentuk awan campuran yang lembut dan ceria!`
    };
  }

  if (elA.state === 'liquid' || elB.state === 'liquid') {
    const liq = elA.state === 'liquid' ? elA : elB;
    const other = elA.state === 'liquid' ? elB : elA;
    const anion = ANION_MAP[liq.s] || ANION_MAP[other.s];
    const chemLabel = anion ? `Senyawa ${aMetal ? elA.name : (bMetal ? elB.name : other.name)} ${anion}` : `Campuran Cair ${elA.name}-${elB.name}`;
    return {
      id: key, layer: 2,
      title: `Ramuan Gelembung ${elA.name}-${elB.name}!`,
      chem: chemLabel,
      formula: `${elA.s} + ${elB.s}`,
      emoji: '🧪', fx: 'splash', bg: '#CFFAFE',
      desc: `Blub-blub-blub! Cairan langsung bergelembung seru saat dicampur dengan ${other.name}!`
    };
  }

  const anion = ANION_MAP[elB.s] || ANION_MAP[elA.s];
  const chemLabel = anion
    ? `Senyawa ${ANION_MAP[elB.s] ? elA.name : elB.name} ${anion}`
    : `Senyawa Biner ${elA.name}-${elB.name}`;
  return {
    id: key, layer: 2,
    title: `Senyawa Baru ${elA.name}-${elB.name}!`,
    chem: chemLabel,
    formula: `${elA.s} + ${elB.s}`,
    emoji: '🌟', fx: 'sparkle', bg: '#FCE7F3',
    desc: `Hore! ${elA.name} dan ${elB.name} saling bergandengan tangan membentuk ${chemLabel} di labmu!`
  };
}

/* ============================================================================
   5. PARTICLE EFFECTS ENGINE (Canvas Confetti, Bubbles, Fireworks, Sparks)
   ============================================================================ */
const FXCanvas = (() => {
  const canvas = document.getElementById('fx-canvas');
  const ctx = canvas.getContext('2d');
  let particles = [];
  let rafId = null;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  function spawn(type = 'sparkle', color1 = '#38BDF8', color2 = '#FACC15') {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight * 0.42;
    const palette = [color1, color2, '#F472B6', '#4ADE80', '#FACC15', '#38BDF8'];
    const count = type === 'firework' ? 75 : type === 'boom' ? 55 : 42;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (type === 'bubble' ? 1.5 : 3) + Math.random() * (type === 'firework' ? 9 : 6);
      particles.push({
        x: cx + (Math.random() - 0.5) * 60,
        y: cy + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: type === 'bubble' ? -(2 + Math.random() * 5) : Math.sin(angle) * speed - 2.5,
        size: (type === 'bubble' ? 6 : 4) + Math.random() * 8,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 1,
        decay: 0.013 + Math.random() * 0.015,
        kind: type === 'bubble' || type === 'splash' ? 'circle' : (Math.random() > 0.5 ? 'star' : 'rect'),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.2
      });
    }
    if (!rafId) loop();
  }

  function loop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles = particles.filter(p => p.life > 0);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.kind !== 'circle') p.vy += 0.14;
      p.rot += p.vrot;
      p.life -= p.decay;

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.kind === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (p.kind === 'star') {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
          const r = p.size;
          ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      }
      ctx.restore();
    }

    if (particles.length > 0) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  return { spawn };
})();

/* ============================================================================
   6. APP STATE & STORAGE
   ============================================================================ */
const FILTER_OPTIONS = [
  { id: 'fav',         label: '⭐ Favorit' },
  { id: 'all',         label: '🌈 Semua (118)' },
  { id: 'gas',         label: '☁️ Gas & Udara' },
  { id: 'metal',       label: '🔩 Logam Keren' },
  { id: 'liquid',      label: '💧 Cairan' },
  { id: 'body',        label: '🫀 Di Tubuhku' },
  { id: 'home',        label: '🏠 Di Rumah' },
  { id: 'radioactive', label: '☢️ Bercahaya' }
];

const state = {
  tab: 'lab',
  labView: 'shelf',
  labFilter: 'fav',
  labSearch: '',
  encyFilter: 'all',
  encySearch: '',
  slots: [null, null],
  discoveries: {},
  activeReaction: null,
  activeEncyEl: null
};

function loadDiscoveries() {
  try {
    const saved = localStorage.getItem('lab_kimia_cilik_disc_v1');
    if (saved) state.discoveries = JSON.parse(saved);
  } catch (e) {}
}
function saveDiscoveries() {
  try {
    localStorage.setItem('lab_kimia_cilik_disc_v1', JSON.stringify(state.discoveries));
  } catch (e) {}
}

let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('opacity-0', 'translate-y-4');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.classList.add('opacity-0', 'translate-y-4');
  }, 2200);
}

/* ============================================================================
   7. FILTERING & RENDERING UI
   ============================================================================ */
function filterElements(filterId, searchText) {
  const q = (searchText || '').trim().toLowerCase();
  return ELEMENTS.filter(el => {
    if (q) {
      const match = el.name.toLowerCase().includes(q) ||
                    el.s.toLowerCase() === q ||
                    String(el.n) === q ||
                    el.role.toLowerCase().includes(q);
      if (!match) return false;
      return true;
    }
    switch (filterId) {
      case 'fav':         return el.tags.includes('fav');
      case 'gas':         return el.state === 'gas';
      case 'liquid':      return el.state === 'liquid';
      case 'metal':       return METAL_CATS.has(el.cat);
      case 'body':        return el.tags.includes('body');
      case 'home':        return el.tags.includes('home');
      case 'radioactive': return el.tags.includes('radioactive');
      default:            return true;
    }
  });
}

function renderFilterStrip(containerId, activeId, onPick) {
  const el = document.getElementById(containerId);
  el.innerHTML = FILTER_OPTIONS.map(f => {
    const active = f.id === activeId;
    return `
      <button data-filter="${f.id}" class="btn-toy shrink-0 px-3.5 py-2 rounded-2xl font-display font-bold text-sm border-2 transition ${
        active
          ? 'bg-sky-500 text-white border-sky-600'
          : 'bg-amber-50 text-slate-700 border-amber-200 hover:bg-amber-100'
      }">
        ${f.label}
      </button>
    `;
  }).join('');

  el.querySelectorAll('button[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      SoundFX.pop();
      onPick(btn.dataset.filter);
    });
  });
}

function renderSlots() {
  for (let i = 0; i < 2; i++) {
    const slotBtn = document.getElementById(`slot-${i}`);
    const content = document.getElementById(`slot-${i}-content`);
    const item = state.slots[i];

    if (item) {
      slotBtn.classList.remove('border-dashed');
      slotBtn.classList.add('border-solid', 'shadow-md');
      slotBtn.style.backgroundColor = `${item.color}18`;
      content.innerHTML = `
        <div class="w-24 h-24 sm:w-28 sm:h-28 animate-pop">
          ${renderCartoonSVG(item, 'excited')}
        </div>
        <div class="font-display font-bold text-lg text-slate-800 leading-tight mt-0.5">${item.name}</div>
        <div class="text-xs font-extrabold text-slate-500">${item.s} • Ketuk untuk ganti</div>
      `;
    } else {
      slotBtn.classList.add('border-dashed');
      slotBtn.classList.remove('border-solid', 'shadow-md');
      slotBtn.style.backgroundColor = '';
      const colorCls = i === 0 ? 'bg-sky-100 text-sky-400' : 'bg-pink-100 text-pink-400';
      content.innerHTML = `
        <div class="w-16 h-16 rounded-full ${colorCls} flex items-center justify-center text-3xl mb-1.5 group-hover:scale-110 transition">➕</div>
        <p class="font-display font-bold text-slate-400 text-sm sm:text-base">${i === 0 ? 'Ketuk unsur pertama' : 'Ketuk unsur kedua'}</p>
      `;
    }
  }

  const [a, b] = state.slots;
  const stop1 = document.getElementById('liq-stop-1');
  const stop2 = document.getElementById('liq-stop-2');
  const rect = document.getElementById('flask-liquid-rect');
  const topEll = document.getElementById('flask-liquid-top');
  const mixBtn = document.getElementById('btn-mix');
  const hint = document.getElementById('lab-hint');

  if (a && b) {
    stop1.setAttribute('stop-color', a.color);
    stop2.setAttribute('stop-color', b.color);
    rect.setAttribute('y', '66');
    rect.setAttribute('height', '68');
    topEll.setAttribute('cy', '66');
    mixBtn.disabled = false;
    mixBtn.classList.add('animate-ready');
    hint.textContent = `Siap! Tekan tombol CAMPUR untuk melihat hasilnya!`;
  } else if (a || b) {
    const one = a || b;
    stop1.setAttribute('stop-color', one.color);
    stop2.setAttribute('stop-color', one.color);
    rect.setAttribute('y', '84');
    rect.setAttribute('height', '50');
    topEll.setAttribute('cy', '84');
    mixBtn.disabled = true;
    mixBtn.classList.remove('animate-ready');
    hint.textContent = `Bagus! Sekarang pilih 1 unsur lagi ya!`;
  } else {
    stop1.setAttribute('stop-color', '#38BDF8');
    stop2.setAttribute('stop-color', '#818CF8');
    rect.setAttribute('y', '104');
    rect.setAttribute('height', '30');
    topEll.setAttribute('cy', '104');
    mixBtn.disabled = true;
    mixBtn.classList.remove('animate-ready');
    hint.textContent = `Pilih 2 unsur di bawah untuk dicampur!`;
  }

  // Sync Floating Sticky Mini-Mixer Bar
  for (let i = 0; i < 2; i++) {
    const mBtn = document.getElementById(`mini-slot-${i}`);
    const mContent = document.getElementById(`mini-slot-${i}-content`);
    const item = state.slots[i];
    if (item) {
      mBtn.classList.remove('border-dashed');
      mBtn.classList.add('border-solid');
      mBtn.style.backgroundColor = `${item.color}22`;
      mContent.innerHTML = `
        <div class="w-8 h-8 shrink-0">${renderCartoonSVG(item, 'happy')}</div>
        <div class="min-w-0 text-left leading-tight">
          <div class="font-display font-bold text-xs text-slate-800 truncate">${item.s}</div>
          <div class="text-[10px] font-bold text-slate-500 truncate">${item.name}</div>
        </div>
      `;
    } else {
      mBtn.classList.add('border-dashed');
      mBtn.classList.remove('border-solid');
      mBtn.style.backgroundColor = '';
      const cls = i === 0 ? 'bg-sky-100 text-sky-500' : 'bg-pink-100 text-pink-500';
      mContent.innerHTML = `
        <span class="w-7 h-7 rounded-full ${cls} flex items-center justify-center text-sm font-bold shrink-0">➕</span>
        <span class="font-display font-bold text-xs text-slate-400 truncate">${i === 0 ? 'Bahan 1' : 'Bahan 2'}</span>
      `;
    }
  }
  const miniMixBtn = document.getElementById('btn-mini-mix');
  if (a && b) {
    miniMixBtn.disabled = false;
    miniMixBtn.classList.add('animate-ready');
  } else {
    miniMixBtn.disabled = true;
    miniMixBtn.classList.remove('animate-ready');
  }
}

function renderLabElements() {
  const container = document.getElementById('lab-elements-container');
  const filtersDiv = document.getElementById('lab-filters');
  const modeShelf = document.getElementById('mode-shelf');
  const modeTable = document.getElementById('mode-table');

  if (state.labView === 'shelf') {
    modeShelf.className = 'px-3.5 py-1.5 rounded-xl font-display font-bold text-sm bg-white text-slate-800 shadow-sm transition';
    modeTable.className = 'px-3.5 py-1.5 rounded-xl font-display font-bold text-sm text-slate-600 hover:text-slate-800 transition';
    filtersDiv.classList.remove('hidden');

    renderFilterStrip('lab-filters', state.labFilter, (fid) => {
      state.labFilter = fid;
      renderLabElements();
    });

    const list = filterElements(state.labFilter, state.labSearch);
    if (list.length === 0) {
      container.innerHTML = `
        <div class="text-center py-10">
          <div class="text-4xl mb-2">🔍</div>
          <p class="font-display font-bold text-slate-500">Unsur tidak ditemukan. Coba ketik nama lain ya!</p>
        </div>`;
      return;
    }

    container.innerHTML = `
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        ${list.map(el => {
          const st = STATE_META[el.state];
          const selected = state.slots.some(s => s && s.s === el.s);
          return `
            <div class="card-toy relative rounded-3xl p-2.5 bg-white cursor-pointer flex flex-col items-center text-center select-none ${
              selected ? 'ring-4 ring-emerald-400 border-emerald-400 bg-emerald-50/40' : 'border-slate-200 hover:border-sky-300'
            }" data-pick="${el.s}" style="border-width: 3px;">
              <div class="w-full flex items-center justify-between px-1 mb-0.5">
                <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full text-slate-800" style="background:${el.color}33">${el.s}</span>
                <button type="button" data-info="${el.s}" title="Lihat Ensiklopedia ${el.name}" class="w-7 h-7 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-extrabold flex items-center justify-center transition" aria-label="Info ${el.name}">📖</button>
              </div>
              <div class="w-20 h-20 my-0.5 pointer-events-none">
                ${renderCartoonSVG(el, 'happy')}
              </div>
              <div class="font-display font-bold text-sm sm:text-base text-slate-800 leading-tight truncate w-full">${el.name}</div>
              <div class="text-[11px] font-bold text-slate-500 mt-0.5">${st.icon} ${st.label}</div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    container.querySelectorAll('[data-pick]').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-info]')) return;
        pickElementForLab(card.dataset.pick);
      });
    });
    container.querySelectorAll('[data-info]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openEncyModal(EL_BY_SYM[btn.dataset.info]);
      });
    });
  } else {
    modeTable.className = 'px-3.5 py-1.5 rounded-xl font-display font-bold text-sm bg-white text-slate-800 shadow-sm transition';
    modeShelf.className = 'px-3.5 py-1.5 rounded-xl font-display font-bold text-sm text-slate-600 hover:text-slate-800 transition';
    filtersDiv.classList.add('hidden');

    const q = state.labSearch.trim().toLowerCase();
    container.innerHTML = `
      <div class="text-xs font-bold text-slate-500 mb-2 flex items-center justify-between flex-wrap gap-2">
        <span>👉 Geser ke kanan/kiri untuk melihat semua 118 unsur di Tabel Periodik asli. Ketuk untuk memasukkan ke tabung!</span>
        <span class="inline-flex gap-2">
          <span>☁️ Gas</span><span>💧 Cair</span><span>🧱 Padat</span>
        </span>
      </div>
      <div class="overflow-x-auto pb-2">
        <div class="ptable-grid">
          ${ELEMENTS.map(el => {
            const match = !q || el.name.toLowerCase().includes(q) || el.s.toLowerCase().includes(q) || String(el.n) === q;
            const selected = state.slots.some(s => s && s.s === el.s);
            return `
              <button type="button" data-pick="${el.s}" style="grid-row:${el.row}; grid-column:${el.col}; background:${el.color}28; border-color:${selected ? '#10B981' : el.color};"
                class="rounded-xl p-1 border-2 flex flex-col items-center justify-center text-center transition hover:scale-110 hover:z-10 ${match ? 'opacity-100' : 'opacity-20'} ${selected ? 'ring-2 ring-emerald-500' : ''}">
                <span class="text-[9px] font-extrabold text-slate-500 leading-none self-start">${el.n}</span>
                <span class="font-display font-bold text-sm text-slate-800 leading-tight">${el.s}</span>
                <span class="text-[8px] font-bold text-slate-700 truncate w-full leading-tight">${el.name}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-pick]').forEach(btn => {
      btn.addEventListener('click', () => pickElementForLab(btn.dataset.pick));
    });
  }
}

function renderEncyclopedia() {
  renderFilterStrip('ency-filters', state.encyFilter, (fid) => {
    state.encyFilter = fid;
    renderEncyclopedia();
  });

  const list = filterElements(state.encyFilter, state.encySearch);
  const grid = document.getElementById('ency-grid');

  if (list.length === 0) {
    grid.innerHTML = `<div class="col-span-full text-center py-12 font-display font-bold text-slate-500">Tidak ada unsur yang cocok 🔍</div>`;
    return;
  }

  grid.innerHTML = list.map(el => {
    const st = STATE_META[el.state];
    return `
      <button type="button" data-ency="${el.s}" class="card-toy rounded-3xl p-3 bg-white border-slate-200 hover:border-violet-400 flex flex-col items-center text-center" style="border-width: 3px;">
        <div class="w-full flex items-center justify-between text-xs font-extrabold">
          <span class="text-slate-400">#${el.n}</span>
          <span class="px-2 py-0.5 rounded-full text-slate-800" style="background:${el.color}33">${el.s}</span>
        </div>
        <div class="w-24 h-24 my-1">
          ${renderCartoonSVG(el, 'happy')}
        </div>
        <div class="font-display font-bold text-base text-slate-800">${el.name}</div>
        <div class="text-xs font-bold text-slate-500 mt-0.5">${st.icon} ${st.label}</div>
        <p class="text-[11px] font-bold text-violet-600 mt-1.5 line-clamp-2">${el.role}</p>
      </button>
    `;
  }).join('');

  grid.querySelectorAll('[data-ency]').forEach(btn => {
    btn.addEventListener('click', () => openEncyModal(EL_BY_SYM[btn.dataset.ency]));
  });
}

function renderDiscoveryBook() {
  const keys = Object.keys(state.discoveries);
  document.getElementById('badge-count').textContent = keys.length;
  document.getElementById('book-stats').textContent = `${keys.length} Penemuan`;

  const grid = document.getElementById('book-grid');
  if (keys.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full bg-white rounded-3xl border-4 border-dashed border-amber-300 p-10 text-center">
        <div class="text-5xl mb-3">🧪✨</div>
        <h3 class="font-display text-xl font-bold text-slate-700">Belum ada stiker penemuan!</h3>
        <p class="text-sm font-bold text-slate-500 mt-1">Ayo kembali ke Ruang Campur dan gabungkan dua unsur pertamamu!</p>
        <button id="btn-go-lab" class="btn-toy mt-4 px-5 py-2.5 rounded-2xl bg-sky-500 text-white font-display font-bold border-2 border-sky-600">
          🧪 Mulai Mencampur!
        </button>
      </div>
    `;
    const goBtn = document.getElementById('btn-go-lab');
    if (goBtn) goBtn.addEventListener('click', () => switchTab('lab'));
    return;
  }

  grid.innerHTML = keys.slice().reverse().map(k => {
    const d = state.discoveries[k];
    const elA = EL_BY_SYM[d.elA];
    const elB = EL_BY_SYM[d.elB];
    return `
      <div class="card-toy bg-white rounded-3xl border-amber-200 p-4 flex flex-col justify-between gap-2.5" style="border-width:3px;">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl border-2 border-slate-100" style="background:${d.bg || '#FEF3C7'}">
              ${d.emoji}
            </div>
            <div>
              <h4 class="font-display font-bold text-lg text-slate-800 leading-tight">${d.title}</h4>
              <div class="text-xs font-extrabold text-sky-700">🔬 ${d.chem || d.formula}</div>
              <span class="text-[11px] font-bold text-slate-400">${d.formula}</span>
            </div>
          </div>
          <span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full ${d.layer === 1 ? 'bg-amber-100 text-amber-800' : 'bg-sky-100 text-sky-700'}">
            ${d.layer === 1 ? '⭐ Spesial' : '✨ Eksperimen'}
          </span>
        </div>
        <p class="text-xs sm:text-sm font-bold text-slate-600 leading-relaxed">${d.desc}</p>
        <div class="flex items-center justify-between pt-2 border-t-2 border-slate-100">
          <span class="text-xs font-extrabold text-slate-500">${elA ? elA.name : d.elA} + ${elB ? elB.name : d.elB}</span>
          <button type="button" data-speak-disc="${k}" class="px-3 py-1 rounded-xl bg-violet-100 hover:bg-violet-200 text-violet-700 font-display font-bold text-xs transition">
            🔊 Dengar
          </button>
        </div>
      </div>
    `;
  }).join('');

  grid.querySelectorAll('[data-speak-disc]').forEach(btn => {
    btn.addEventListener('click', () => {
      const d = state.discoveries[btn.dataset.speakDisc];
      if (d) Voice.speak(`${d.title}. ${d.desc}`);
    });
  });
}

/* ============================================================================
   8. INTERACTION HANDLERS
   ============================================================================ */
function pickElementForLab(sym) {
  const el = EL_BY_SYM[sym];
  if (!el) return;
  SoundFX.pop();

  if (!state.slots[0]) {
    state.slots[0] = el;
  } else if (!state.slots[1]) {
    state.slots[1] = el;
  } else {
    state.slots[0] = state.slots[1];
    state.slots[1] = el;
  }

  if (Voice.auto) Voice.speak(el.name);
  renderSlots();
  renderLabElements();
}

function handleMix() {
  const [a, b] = state.slots;
  if (!a || !b) return;

  const bench = document.getElementById('lab-bench');
  bench.classList.remove('animate-shake');
  void bench.offsetWidth;
  bench.classList.add('animate-shake');

  SoundFX.bubble();

  setTimeout(() => {
    const res = mixElements(a, b);
    state.activeReaction = { ...res, elA: a, elB: b };

    const isNew = !state.discoveries[res.id];
    if (isNew) {
      state.discoveries[res.id] = {
        title: res.title, chem: res.chem || res.formula, formula: res.formula, emoji: res.emoji,
        desc: res.desc, bg: res.bg, layer: res.layer, elA: a.s, elB: b.s
      };
      saveDiscoveries();
      document.getElementById('badge-count').textContent = Object.keys(state.discoveries).length;
    }

    if (res.fx === 'boom') { SoundFX.boom(); FXCanvas.spawn('boom', a.color, b.color); }
    else if (res.fx === 'firework') { SoundFX.tada(); FXCanvas.spawn('firework', a.color, b.color); }
    else if (res.fx === 'boing') { SoundFX.boing(); }
    else if (res.fx === 'splash' || res.fx === 'bubble') { SoundFX.tada(); FXCanvas.spawn('bubble', a.color, b.color); }
    else { SoundFX.tada(); FXCanvas.spawn('sparkle', a.color, b.color); }

    openReactionModal(res, a, b, isNew);
  }, 420);
}

function openReactionModal(res, a, b, isNew) {
  const modal = document.getElementById('modal-reaction');
  const badge = document.getElementById('reaction-badge');
  const visual = document.getElementById('reaction-visual');

  badge.textContent = isNew ? '🎉 Penemuan Baru Tersimpan!' : '✨ Sudah Ada di Koleksimu!';
  badge.className = `inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wide mb-3 ${
    isNew ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-100 text-sky-700'
  }`;

  const mood = res.mood || 'excited';
  visual.style.background = res.isAlloy
    ? `linear-gradient(135deg, ${res.colorA}44, ${res.colorB}55)`
    : (res.bg || '#FEF3C7');

  visual.innerHTML = `
    <div class="flex items-center justify-center gap-2 mb-2">
      <div class="w-16 h-16">${renderCartoonSVG(a, mood)}</div>
      <span class="font-display text-2xl font-bold text-slate-400">+</span>
      <div class="w-16 h-16">${renderCartoonSVG(b, mood)}</div>
      <span class="font-display text-2xl font-bold text-slate-400">➔</span>
      <div class="w-20 h-20 rounded-3xl bg-white/90 shadow-md border-2 border-white flex items-center justify-center text-5xl animate-pop">
        ${res.emoji}
      </div>
    </div>
    ${res.isAlloy ? `<div class="w-40 h-3 rounded-full border border-white shadow-inner" style="background:linear-gradient(90deg, ${res.colorA}, ${res.colorB})"></div>` : ''}
  `;

  document.getElementById('reaction-title').textContent = res.title;
  document.getElementById('reaction-chemname').textContent = `🔬 Nama Kimia: ${res.chem || res.formula}`;
  document.getElementById('reaction-formula').textContent = `Rumus / Komposisi: ${res.formula}`;
  document.getElementById('reaction-desc').textContent = res.desc;

  modal.classList.remove('hidden');
  if (Voice.auto) Voice.speak(`${res.title}. ${res.desc}`);
}

function closeReactionModal() {
  document.getElementById('modal-reaction').classList.add('hidden');
  Voice.stop();
}

function openEncyModal(el) {
  if (!el) return;
  state.activeEncyEl = el;
  SoundFX.sparkle();

  const st = STATE_META[el.state];
  document.getElementById('ency-num').textContent = `Nomor ${el.n}`;
  const stBadge = document.getElementById('ency-state');
  stBadge.textContent = `${st.icon} ${st.label}`;
  stBadge.className = `px-3 py-1 rounded-full font-bold text-xs ${st.bg}`;
  document.getElementById('ency-cat').textContent = CAT_LABELS[el.cat] || el.cat;

  const stage = document.getElementById('ency-char-stage');
  stage.style.background = `${el.color}22`;
  document.getElementById('ency-char-svg').innerHTML = renderCartoonSVG(el, 'happy');

  document.getElementById('ency-name').textContent = el.name;
  document.getElementById('ency-symbol-line').textContent = `Simbol Kimia: ${el.s}`;
  document.getElementById('ency-role').textContent = el.role;
  document.getElementById('ency-fact').textContent = el.fact;

  document.getElementById('modal-ency').classList.remove('hidden');
  if (Voice.auto) Voice.speak(`${el.name}. ${el.fact}`);
}

function closeEncyModal() {
  document.getElementById('modal-ency').classList.add('hidden');
  Voice.stop();
}

function switchTab(tab) {
  state.tab = tab;
  SoundFX.pop();
  Voice.stop();

  const views = { lab: 'view-lab', ency: 'view-ency', book: 'view-book' };
  const navs  = { lab: 'nav-lab',  ency: 'nav-ency',  book: 'nav-book' };

  Object.keys(views).forEach(k => {
    document.getElementById(views[k]).classList.toggle('hidden', k !== tab);
    const btn = document.getElementById(navs[k]);
    if (k === tab) {
      btn.className = 'btn-toy flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-2xl font-display font-bold text-sm sm:text-base flex items-center justify-center gap-1.5 bg-sky-500 text-white border-2 border-sky-600';
    } else {
      btn.className = 'btn-toy flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-2xl font-display font-bold text-sm sm:text-base flex items-center justify-center gap-1.5 bg-white text-slate-700 border-2 border-slate-200';
    }
  });

  updateStickyMixerVisibility();
  if (tab === 'ency') renderEncyclopedia();
  if (tab === 'book') renderDiscoveryBook();
}

function updateStickyMixerVisibility() {
  const bar = document.getElementById('sticky-mixer');
  const bench = document.getElementById('lab-bench');
  const header = document.getElementById('app-header');
  if (!bar || !bench) return;
  if (state.tab !== 'lab') {
    bar.classList.add('hidden');
    return;
  }
  const headerH = header ? Math.ceil(header.getBoundingClientRect().height) : 72;
  bar.style.top = `${headerH + 6}px`;
  const rect = bench.getBoundingClientRect();
  const benchScrolledOut = rect.bottom < headerH + 20;
  bar.classList.toggle('hidden', !benchScrolledOut);
}

/* ============================================================================
   9. WIRE EVENTS & INITIALIZE
   ============================================================================ */
function init() {
  loadDiscoveries();
  document.getElementById('badge-count').textContent = Object.keys(state.discoveries).length;

  document.getElementById('nav-lab').addEventListener('click', () => switchTab('lab'));
  document.getElementById('nav-ency').addEventListener('click', () => switchTab('ency'));
  document.getElementById('nav-book').addEventListener('click', () => switchTab('book'));

  // Unlock BGM on first user tap/click
  document.addEventListener('pointerdown', () => BGM.unlock(), { once: true });

  const btnBgm = document.getElementById('btn-bgm');
  const bgmLabel = document.getElementById('bgm-label');
  btnBgm.addEventListener('click', () => {
    const m = BGM.cycle();
    if (m === 'musicbox') {
      btnBgm.innerHTML = '<span>🎵</span><span id="bgm-label" class="hidden md:inline">Kotak Musik</span>';
      btnBgm.className = 'btn-toy px-2.5 h-10 rounded-2xl bg-amber-100 text-amber-800 border-2 border-amber-300 flex items-center justify-center gap-1 text-sm font-display font-bold';
      showToast('🎵 Musik: Kotak Musik Lembut');
    } else if (m === 'harvest') {
      btnBgm.innerHTML = '<span>🌾</span><span id="bgm-label" class="hidden md:inline">Harvest</span>';
      btnBgm.className = 'btn-toy px-2.5 h-10 rounded-2xl bg-lime-100 text-lime-800 border-2 border-lime-300 flex items-center justify-center gap-1 text-sm font-display font-bold';
      showToast('🌾 Musik: Ceria ala Harvest Moon!');
    } else {
      btnBgm.innerHTML = '<span>🔇</span><span id="bgm-label" class="hidden md:inline">Mati</span>';
      btnBgm.className = 'btn-toy px-2.5 h-10 rounded-2xl bg-slate-100 text-slate-400 border-2 border-slate-300 flex items-center justify-center gap-1 text-sm font-display font-bold';
      showToast('🔇 Musik latar dimatikan');
    }
  });

  const btnSound = document.getElementById('btn-sound');
  btnSound.addEventListener('click', () => {
    SoundFX.enabled = !SoundFX.enabled;
    btnSound.textContent = SoundFX.enabled ? '🔊' : '🔇';
    btnSound.className = SoundFX.enabled
      ? 'btn-toy w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 border-2 border-emerald-300 flex items-center justify-center text-lg'
      : 'btn-toy w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 border-2 border-slate-300 flex items-center justify-center text-lg';
    showToast(SoundFX.enabled ? 'Efek suara aktif! 🔊' : 'Efek suara dimatikan 🔇');
  });

  const btnVoiceStyle = document.getElementById('btn-voice-style');
  const modalVoice = document.getElementById('modal-voice');
  const voiceSelect = document.getElementById('voice-device-select');

  function populateVoiceList() {
    const list = Voice.getIndonesianVoices();
    if (!list.length) {
      voiceSelect.innerHTML = '<option value="">Suara bawaan perangkat</option>';
      return;
    }
    voiceSelect.innerHTML = '<option value="">Otomatis (Pilih yang paling lembut)</option>' +
      list.map(v => `<option value="${v.voiceURI}" ${v.voiceURI === Voice.selectedVoiceURI ? 'selected' : ''}>${v.name} (${v.lang})</option>`).join('');
  }

  function refreshVoicePresetUI() {
    document.querySelectorAll('[data-vpreset]').forEach(btn => {
      const active = btn.dataset.vpreset === Voice.preset;
      btn.className = active
        ? 'btn-toy p-2.5 rounded-2xl border-2 border-pink-400 bg-pink-50 text-center ring-2 ring-pink-300'
        : 'btn-toy p-2.5 rounded-2xl border-2 border-slate-200 bg-white text-center';
    });
    const cfg = Voice.PRESETS[Voice.preset];
    btnVoiceStyle.innerHTML = `<span>${cfg.icon}</span><span id="voice-style-label" class="hidden md:inline">${cfg.label}</span>`;
  }

  btnVoiceStyle.addEventListener('click', () => {
    SoundFX.pop();
    populateVoiceList();
    refreshVoicePresetUI();
    modalVoice.classList.remove('hidden');
  });
  document.getElementById('close-voice').addEventListener('click', () => modalVoice.classList.add('hidden'));
  document.getElementById('btn-save-voice').addEventListener('click', () => {
    SoundFX.sparkle();
    modalVoice.classList.add('hidden');
    const cfg = Voice.PRESETS[Voice.preset];
    showToast(`${cfg.icon} Suara narator: ${cfg.label}!`);
  });
  modalVoice.addEventListener('click', (e) => {
    if (e.target.id === 'modal-voice') modalVoice.classList.add('hidden');
  });
  document.querySelectorAll('[data-vpreset]').forEach(btn => {
    btn.addEventListener('click', () => {
      SoundFX.pop();
      Voice.preset = btn.dataset.vpreset;
      refreshVoicePresetUI();
      Voice.speak('Halo! Ayo kita campur unsur kimia yang seru!');
    });
  });
  voiceSelect.addEventListener('change', (e) => {
    Voice.selectedVoiceURI = e.target.value;
    Voice.speak('Halo! Ini suara baruku!');
  });
  document.getElementById('btn-test-voice').addEventListener('click', () => {
    Voice.speak('Wah hebat! Hidrogen dan Oksigen jadi air segar!');
  });

  const btnVoice = document.getElementById('btn-voice');
  btnVoice.addEventListener('click', () => {
    Voice.auto = !Voice.auto;
    btnVoice.textContent = Voice.auto ? '🗣️' : '🤫';
    btnVoice.className = Voice.auto
      ? 'btn-toy w-10 h-10 rounded-2xl bg-violet-100 text-violet-700 border-2 border-violet-300 flex items-center justify-center text-lg'
      : 'btn-toy w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 border-2 border-slate-300 flex items-center justify-center text-lg';
    showToast(Voice.auto ? 'Suara cerita otomatis aktif! 🗣️' : 'Suara otomatis dimatikan 🤫');
  });

  document.getElementById('slot-0').addEventListener('click', () => {
    if (state.slots[0]) { SoundFX.unpop(); state.slots[0] = null; renderSlots(); renderLabElements(); }
  });
  document.getElementById('slot-1').addEventListener('click', () => {
    if (state.slots[1]) { SoundFX.unpop(); state.slots[1] = null; renderSlots(); renderLabElements(); }
  });

  // Floating Mini-Mixer Bar interactions
  document.getElementById('mini-slot-0').addEventListener('click', () => {
    if (state.slots[0]) { SoundFX.unpop(); state.slots[0] = null; renderSlots(); renderLabElements(); }
  });
  document.getElementById('mini-slot-1').addEventListener('click', () => {
    if (state.slots[1]) { SoundFX.unpop(); state.slots[1] = null; renderSlots(); renderLabElements(); }
  });
  document.getElementById('btn-mini-mix').addEventListener('click', () => {
    if (!state.slots[0] || !state.slots[1]) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => handleMix(), 340);
  });
  window.addEventListener('scroll', updateStickyMixerVisibility, { passive: true });
  window.addEventListener('resize', updateStickyMixerVisibility, { passive: true });

  document.getElementById('btn-mix').addEventListener('click', handleMix);
  document.getElementById('btn-clear').addEventListener('click', () => {
    SoundFX.unpop();
    state.slots = [null, null];
    renderSlots();
    renderLabElements();
  });
  document.getElementById('btn-random').addEventListener('click', () => {
    SoundFX.sparkle();
    const recipeKeys = Object.keys(RECIPES);
    if (Math.random() < 0.7) {
      const k = recipeKeys[Math.floor(Math.random() * recipeKeys.length)];
      const [s1, s2] = k.split('+');
      state.slots = [EL_BY_SYM[s1], EL_BY_SYM[s2]];
    } else {
      const e1 = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
      const e2 = ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
      state.slots = [e1, e2];
    }
    renderSlots();
    renderLabElements();
    showToast('🎲 Unsur acak siap dicampur! Tekan CAMPUR!');
  });

  document.getElementById('mode-shelf').addEventListener('click', () => {
    SoundFX.pop(); state.labView = 'shelf'; renderLabElements();
  });
  document.getElementById('mode-table').addEventListener('click', () => {
    SoundFX.pop(); state.labView = 'table'; renderLabElements();
  });

  const labSearch = document.getElementById('lab-search');
  const labSearchClear = document.getElementById('lab-search-clear');
  labSearch.addEventListener('input', (e) => {
    state.labSearch = e.target.value;
    labSearchClear.classList.toggle('hidden', !state.labSearch);
    renderLabElements();
  });
  labSearchClear.addEventListener('click', () => {
    state.labSearch = '';
    labSearch.value = '';
    labSearchClear.classList.add('hidden');
    renderLabElements();
  });

  document.getElementById('ency-search').addEventListener('input', (e) => {
    state.encySearch = e.target.value;
    renderEncyclopedia();
  });

  document.getElementById('close-reaction').addEventListener('click', closeReactionModal);
  document.getElementById('modal-reaction').addEventListener('click', (e) => {
    if (e.target.id === 'modal-reaction') closeReactionModal();
  });
  document.getElementById('btn-speak-reaction').addEventListener('click', () => {
    if (state.activeReaction) {
      Voice.speak(`${state.activeReaction.title}. ${state.activeReaction.desc}`);
    }
  });
  document.getElementById('btn-mix-again').addEventListener('click', () => {
    closeReactionModal();
    state.slots = [null, null];
    renderSlots();
    renderLabElements();
  });

  document.getElementById('close-ency').addEventListener('click', closeEncyModal);
  document.getElementById('modal-ency').addEventListener('click', (e) => {
    if (e.target.id === 'modal-ency') closeEncyModal();
  });
  document.getElementById('ency-char-stage').addEventListener('click', () => {
    if (!state.activeEncyEl) return;
    SoundFX.giggle();
    const svgBox = document.getElementById('ency-char-svg');
    svgBox.innerHTML = renderCartoonSVG(state.activeEncyEl, 'excited');
    FXCanvas.spawn('sparkle', state.activeEncyEl.color, '#FACC15');
    setTimeout(() => {
      if (state.activeEncyEl) svgBox.innerHTML = renderCartoonSVG(state.activeEncyEl, 'happy');
    }, 900);
  });
  document.getElementById('btn-speak-ency').addEventListener('click', () => {
    if (state.activeEncyEl) {
      Voice.speak(`${state.activeEncyEl.name}. ${state.activeEncyEl.role}. Tahukah kamu? ${state.activeEncyEl.fact}`);
    }
  });
  document.getElementById('btn-use-element').addEventListener('click', () => {
    const el = state.activeEncyEl;
    closeEncyModal();
    if (el) {
      switchTab('lab');
      pickElementForLab(el.s);
      showToast(`🧪 ${el.name} masuk ke Ruang Campur!`);
    }
  });

  renderSlots();
  renderLabElements();
}

window.addEventListener('DOMContentLoaded', init);
