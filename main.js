const ENDPOINT = '/api/proxy';

const AD_SECS = 8;

const urlInput = document.getElementById('urlInput');
const btnGo = document.getElementById('btnGo');
const statusEl = document.getElementById('statusEl');
const resultEl = document.getElementById('resultEl');
const videoEl = document.getElementById('videoEl');
const metaTitle = document.getElementById('metaTitle');
const metaDur = document.getElementById('metaDur');
const qNotice = document.getElementById('qNotice');
const qNoticeText = document.getElementById('qNoticeText');
const hdLabel = document.getElementById('hdLabel');
const hdRight = document.getElementById('hdRight');
const btnSD = document.getElementById('btnSD');
const btnHD = document.getElementById('btnHD');
const corsWarn = document.getElementById('corsWarn');
const corsToggle = document.getElementById('corsToggle');
const proxyBox = document.getElementById('proxyBox');
const dlOverlay = document.getElementById('dlOverlay');
const dlText = document.getElementById('dlText');
const dlFill = document.getElementById('dlFill');
const adOverlay = document.getElementById('adOverlay');
const adFill = document.getElementById('adFill');
const adLabel = document.getElementById('adLabel');
const btnContinue = document.getElementById('btnContinue');

let vData = null;
let hdUnlocked = false;

function setStatus(msg, type = 'info') {
  statusEl.className = 'status show ' + type;
  const ico = { info: 'fa-circle-info', error: 'fa-circle-xmark', success: 'fa-circle-check' };
  statusEl.innerHTML = `<i class="fas ${ico[type]}"></i> ${msg}`;
}

function clearStatus() {
  statusEl.className = 'status';
}

function fmt(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

async function fetchVideo(url) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Accept': 'application/json'
    },
    body: `url=${encodeURIComponent(url)}&hd=1`
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json.code !== 0 || !json.data) throw new Error(json.msg || 'Video tidak ditemukan');
  return json.data;
}

function renderResult(data) {
  const sdUrl = data.play;
  const hdUrl = data.hdplay || null;
  const cover = data.cover || '';

  if (!sdUrl) throw new Error('URL video tidak ditemukan');

  let hdAvailable = false;
  let validHdUrl = sdUrl;
  
  if (hdUrl && hdUrl.trim() !== '' && hdUrl !== sdUrl) {
    if (hdUrl.startsWith('http://') || hdUrl.startsWith('https://')) {
      hdAvailable = true;
      validHdUrl = hdUrl;
    }
  }

  vData = {
    sdUrl: sdUrl,
    hdUrl: validHdUrl,
    cover: cover,
    title: data.title || 'Video TikTok',
    dur: data.duration || 0,
    hdAvailable: hdAvailable
  };

  hdUnlocked = false;

  videoEl.poster = cover;
  videoEl.src = sdUrl;
  videoEl.load();

  const t = vData.title;
  metaTitle.textContent = t.length > 55 ? t.slice(0, 55) + '…' : t;
  metaDur.textContent = fmt(vData.dur);

  if (!hdAvailable) {
    qNotice.style.display = 'flex';
    qNoticeText.textContent = '⚠️ Video ini tidak memiliki versi HD. Tombol HD akan mengunduh versi terbaik yang tersedia (720p).';
    hdLabel.textContent = '720p';
    hdLabel.className = 'q-pill q-sd';
  } else {
    qNotice.style.display = 'none';
    hdLabel.textContent = '1080p';
    hdLabel.className = 'q-pill q-hd';
  }

  hdRight.textContent = 'Tonton iklan';
  resultEl.classList.add('show');
  btnSD.disabled = false;
  btnHD.disabled = false;
  resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function downloadVideo(url, filename) {
  dlOverlay.classList.add('show');
  dlText.textContent = 'Mempersiapkan video…';
  dlFill.style.width = '30%';

  await new Promise(resolve => setTimeout(resolve, 800));
  
  dlFill.style.width = '100%';
  dlText.textContent = 'Membuka video…';
  
  setTimeout(() => {
    dlOverlay.classList.remove('show');
    
    const newTab = window.open(url, '_blank');
    
    if (newTab) {
      setStatus(`✅ Video dibuka di tab baru. Klik kanan pada video → "Save video as..." untuk menyimpan sebagai ${filename}`, 'success');
    } else {
      setStatus(`⚠️ Popup mungkin diblokir. <a href="${url}" target="_blank" style="color:#2563eb">Klik di sini</a> untuk membuka video, lalu klik kanan save.`, 'info');
    }
  }, 500);
}

function showAd() {
  return new Promise(resolve => {
    adOverlay.classList.add('show');
    adFill.style.width = '0%';
    btnContinue.disabled = true;
    btnContinue.textContent = `Tunggu ${AD_SECS} detik…`;
    adLabel.textContent = 'Harap tunggu iklan selesai…';

    let elapsed = 0;
    const iv = setInterval(() => {
      elapsed++;
      adFill.style.width = (elapsed / AD_SECS * 100) + '%';
      const rem = AD_SECS - elapsed;
      if (rem > 0) {
        btnContinue.textContent = `Tunggu ${rem} detik…`;
        adLabel.textContent = `Iklan selesai dalam ${rem} detik…`;
      } else {
        clearInterval(iv);
        btnContinue.disabled = false;
        btnContinue.innerHTML = '<i class="fas fa-download"></i> Download HD Sekarang';
        adLabel.innerHTML = '<i class="fas fa-check-circle" style="color:#16a34a"></i> Iklan selesai — terima kasih!';
      }
    }, 1000);

    btnContinue.onclick = () => {
      if (!btnContinue.disabled) {
        adOverlay.classList.remove('show');
        btnContinue.onclick = null;
        resolve(true);
      }
    };
  });
}

btnGo.addEventListener('click', async () => {
  const raw = urlInput.value.trim();
  if (!raw) { setStatus('Masukkan link TikTok terlebih dahulu.', 'error'); return; }
  if (!raw.includes('tiktok.com')) { setStatus('Link harus dari domain tiktok.com', 'error'); return; }

  resultEl.classList.remove('show');
  vData = null;
  hdUnlocked = false;
  corsWarn.classList.remove('show');
  clearStatus();

  btnGo.disabled = true;
  btnGo.innerHTML = '<span class="spin"></span> Memproses…';
  setStatus('Mengambil data video…');

  try {
    const data = await fetchVideo(raw);
    renderResult(data);
    clearStatus();
  } catch (err) {
    const msg = err.message || '';
    if (msg.toLowerCase().includes('fetch') || msg.toLowerCase().includes('network')) {
      corsWarn.classList.add('show');
      setStatus('Gagal terhubung ke API. Lihat catatan CORS di atas.', 'error');
    } else {
      setStatus(msg, 'error');
    }
  } finally {
    btnGo.disabled = false;
    btnGo.innerHTML = '<i class="fas fa-arrow-right"></i> <span>Proses</span>';
  }
});

urlInput.addEventListener('keydown', e => { if (e.key === 'Enter') btnGo.click(); });

btnSD.addEventListener('click', async () => {
  if (!vData) return;
  btnSD.disabled = true;
  setStatus('Membuka video SD (720p) di tab baru...', 'info');
  await downloadVideo(vData.sdUrl, 'tiksave_720p.mp4');
  btnSD.disabled = false;
});

btnHD.addEventListener('click', async () => {
  if (!vData) return;

  if (hdUnlocked) {
    btnHD.disabled = true;
    setStatus('Membuka video HD di tab baru...', 'info');
    await downloadVideo(vData.hdUrl, 'tiksave_hd.mp4');
    btnHD.disabled = false;
    return;
  }

  const watched = await showAd();
  if (watched) {
    hdUnlocked = true;
    hdRight.textContent = 'Unlocked ✓';
    hdRight.style.color = '#16a34a';
    
    btnHD.disabled = true;
    setStatus('HD unlocked! Membuka video di tab baru...', 'success');
    await downloadVideo(vData.hdUrl, 'tiksave_hd.mp4');
    btnHD.disabled = false;
  }
});

corsToggle.addEventListener('click', e => {
  e.preventDefault();
  proxyBox.classList.toggle('show');
  proxyBox.scrollIntoView({ behavior: 'smooth' });
});